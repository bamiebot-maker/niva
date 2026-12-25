import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import { getDb } from './db.js';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from './crypto.js';
import { getLanguageMeta, isSupportedLanguage, SUPPORTED_LANGUAGES } from './languages.js';
import {
  createSarvamClient,
  SarvamConfigError,
  SarvamUpstreamError,
  type SarvamClient,
} from './sarvam.js';

export interface AuthUser {
  id: number;
  email: string;
  fullName: string;
  preferredLanguage: string;
  createdAt: string;
}

declare module 'express-serve-static-core' {
  interface Request {
    authUser?: AuthUser;
  }
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const signupSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
  fullName: z.string().trim().min(2, 'Full name is required.').max(80),
  preferredLanguage: z
    .string()
    .default('en-IN')
    .refine(isSupportedLanguage, 'Unsupported language code.'),
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const familyMemberSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  relationship: z.string().trim().min(1, 'Relationship is required.').max(60),
  phone: z.string().trim().max(30).optional().default(''),
  preferredLanguage: z
    .string()
    .refine(isSupportedLanguage, 'Unsupported Indian language code.'),
  voiceSpeaker: z.string().trim().max(30).optional(),
  callCadenceDays: z.coerce.number().int().min(1).max(30).optional().default(3),
});

const familyMemberPatchSchema = familyMemberSchema.partial();

const memoryCreateSchema = z.object({
  familyMemberId: z.coerce.number().int().positive().optional().nullable(),
  category: z.enum(['health', 'recipe', 'story', 'bill', 'promise', 'general']).optional(),
  title: z.string().trim().max(120).optional(),
  summary: z.string().trim().min(2, 'Write a note or call highlight.').max(2000),
  autoSummarize: z.boolean().optional().default(false),
  reminderAt: z.string().trim().optional().nullable(),
});

const memoryPatchSchema = z.object({
  completed: z.boolean().optional(),
  reminderAt: z.string().trim().optional().nullable(),
  title: z.string().trim().min(1).max(120).optional(),
});

function createRateLimiter(maxPerMinute: number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const cur = hits.get(key);
    if (!cur || now > cur.resetAt) {
      hits.set(key, { count: 1, resetAt: now + 60_000 });
      next();
      return;
    }
    if (cur.count >= maxPerMinute) {
      res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
      return;
    }
    cur.count += 1;
    next();
  };
}

function parseBearerOrCookieToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const t = authHeader.slice(7).trim();
    if (t) return t;
  }
  const cookieHeader = req.headers.cookie;
  if (cookieHeader) {
    for (const part of cookieHeader.split(';')) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'niva_session') {
        const val = decodeURIComponent(rest.join('='));
        if (val) return val;
      }
    }
  }
  return null;
}

function setSessionCookie(res: Response, rawToken: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  const attrs = [
    `niva_session=${encodeURIComponent(rawToken)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${60 * 60 * 24 * 14}`,
    ...(isProd ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', 'niva_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

export function createApp(options: { dbPath?: string; sarvam?: SarvamClient } = {}) {
  const app = express();
  const sarvam = options.sarvam || createSarvamClient();
  const db = getDb(options.dbPath);

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '4mb' }));

  const requireAuth = (req: Request, res: Response, next: NextFunction) => {
    const raw = parseBearerOrCookieToken(req);
    if (!raw) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const tokenHash = hashToken(raw);
    const row = db
      .prepare(
        `SELECT u.id, u.email, u.full_name, u.preferred_language, u.created_at, s.expires_at
         FROM sessions s
         JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ?`
      )
      .get(tokenHash) as
      | {
          id: number;
          email: string;
          full_name: string;
          preferred_language: string;
          created_at: string;
          expires_at: string;
        }
      | undefined;

    if (!row || new Date(row.expires_at).getTime() <= Date.now()) {
      res.status(401).json({ error: 'Session expired. Please sign in again.' });
      return;
    }

    req.authUser = {
      id: row.id,
      email: row.email,
      fullName: row.full_name,
      preferredLanguage: row.preferred_language,
      createdAt: row.created_at,
    };
    next();
  };

  function handleSarvamError(err: unknown, res: Response) {
    if (err instanceof SarvamConfigError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof SarvamUpstreamError) {
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Internal server error';
    res.status(500).json({ error: msg });
  }

  // ==================== HEALTH & METADATA ====================
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'niva',
      sarvamConfigured: sarvam.isConfigured(),
      languages: SUPPORTED_LANGUAGES,
      timestamp: new Date().toISOString(),
    });
  });

  // ==================== AUTH ====================
  app.post('/api/auth/signup', createRateLimiter(20), (req, res) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
      return;
    }
    const { email, password, fullName, preferredLanguage } = parsed.data;
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const info = db
      .prepare(
        'INSERT INTO users (email, full_name, preferred_language, password_hash, created_at) VALUES (?, ?, ?, ?, ?)'
      )
      .run(email, fullName, preferredLanguage, passwordHash, now);

    const userId = Number(info.lastInsertRowid);
    const { raw, hash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      userId,
      hash,
      expiresAt,
      now
    );

    setSessionCookie(res, raw);
    res.status(201).json({
      token: raw,
      user: { id: userId, email, fullName, preferredLanguage, createdAt: now },
    });
  });

  app.post('/api/auth/login', createRateLimiter(20), (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid login input.' });
      return;
    }
    const { email, password } = parsed.data;
    const row = db
      .prepare('SELECT id, email, full_name, preferred_language, password_hash, created_at FROM users WHERE email = ?')
      .get(email) as
      | {
          id: number;
          email: string;
          full_name: string;
          preferred_language: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const now = new Date().toISOString();
    const { raw, hash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      row.id,
      hash,
      expiresAt,
      now
    );

    setSessionCookie(res, raw);
    res.json({
      token: raw,
      user: {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        preferredLanguage: row.preferred_language,
        createdAt: row.created_at,
      },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const raw = parseBearerOrCookieToken(req);
    if (raw) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(raw));
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.authUser });
  });

  // ==================== FAMILY CIRCLE CRUD ====================
  app.get('/api/family', requireAuth, (req, res) => {
    const rows = db
      .prepare('SELECT * FROM family_members WHERE user_id = ? ORDER BY id DESC')
      .all(req.authUser!.id);
    res.json({ members: rows });
  });

  app.post('/api/family', requireAuth, (req, res) => {
    const parsed = familyMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid family member.' });
      return;
    }
    const d = parsed.data;
    const speaker = d.voiceSpeaker || getLanguageMeta(d.preferredLanguage).defaultSpeaker;
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO family_members (user_id, name, relationship, phone, preferred_language, voice_speaker, call_cadence_days, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(req.authUser!.id, d.name, d.relationship, d.phone, d.preferredLanguage, speaker, d.callCadenceDays, now);

    const created = db
      .prepare('SELECT * FROM family_members WHERE id = ?')
      .get(Number(info.lastInsertRowid));
    res.status(201).json({ member: created });
  });

  app.patch('/api/family/:id', requireAuth, (req, res) => {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      res.status(400).json({ error: 'Invalid family member id.' });
      return;
    }
    const existing = db
      .prepare('SELECT * FROM family_members WHERE id = ? AND user_id = ?')
      .get(memberId, req.authUser!.id) as Record<string, any> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Family member not found.' });
      return;
    }
    const parsed = familyMemberPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
      return;
    }
    const d = parsed.data;
    const nextLang = d.preferredLanguage ?? existing.preferred_language;
    db.prepare(
      `UPDATE family_members
       SET name = ?, relationship = ?, phone = ?, preferred_language = ?, voice_speaker = ?, call_cadence_days = ?
       WHERE id = ? AND user_id = ?`
    ).run(
      d.name ?? existing.name,
      d.relationship ?? existing.relationship,
      d.phone ?? existing.phone,
      nextLang,
      d.voiceSpeaker ?? existing.voice_speaker,
      d.callCadenceDays ?? existing.call_cadence_days,
      memberId,
      req.authUser!.id
    );

    const updated = db.prepare('SELECT * FROM family_members WHERE id = ?').get(memberId);
    res.json({ member: updated });
  });

  app.delete('/api/family/:id', requireAuth, (req, res) => {
    const memberId = Number(req.params.id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      res.status(400).json({ error: 'Invalid family member id.' });
      return;
    }
    const info = db
      .prepare('DELETE FROM family_members WHERE id = ? AND user_id = ?')
      .run(memberId, req.authUser!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Family member not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ==================== CROSS-LANGUAGE VOICE BRIDGE ====================
  app.get('/api/voice-bridge/:memberId', requireAuth, (req, res) => {
    const memberId = Number(req.params.memberId);
    const member = db
      .prepare('SELECT * FROM family_members WHERE id = ? AND user_id = ?')
      .get(memberId, req.authUser!.id);
    if (!member) {
      res.status(404).json({ error: 'Family member not found.' });
      return;
    }
    const messages = db
      .prepare(
        'SELECT * FROM voice_messages WHERE family_member_id = ? AND user_id = ? ORDER BY id DESC LIMIT 40'
      )
      .all(memberId, req.authUser!.id);
    res.json({ member, messages });
  });

  app.post(
    '/api/voice-bridge/:memberId',
    requireAuth,
    createRateLimiter(30),
    upload.single('audio'),
    async (req, res) => {
      try {
        const memberId = Number(req.params.memberId);
        const member = db
          .prepare('SELECT * FROM family_members WHERE id = ? AND user_id = ?')
          .get(memberId, req.authUser!.id) as
          | {
              id: number;
              name: string;
              relationship: string;
              preferred_language: string;
              voice_speaker: string;
            }
          | undefined;

        if (!member) {
          res.status(404).json({ error: 'Family member not found.' });
          return;
        }

        const direction = req.body?.direction === 'inbound' ? 'inbound' : 'outbound';
        const sourceLanguage =
          typeof req.body?.sourceLanguage === 'string' && isSupportedLanguage(req.body.sourceLanguage)
            ? req.body.sourceLanguage
            : direction === 'outbound'
            ? req.authUser!.preferredLanguage
            : member.preferred_language;

        const targetLanguage =
          typeof req.body?.targetLanguage === 'string' && isSupportedLanguage(req.body.targetLanguage)
            ? req.body.targetLanguage
            : direction === 'outbound'
            ? member.preferred_language
            : req.authUser!.preferredLanguage;

        const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
        if (!text && !req.file) {
          res.status(422).json({ error: 'Record a voice message or type text to translate.' });
          return;
        }

        const result = await sarvam.runVoiceBridge({
          text: text || undefined,
          audioBuffer: req.file?.buffer,
          filename: req.file?.originalname,
          mimeType: req.file?.mimetype,
          sourceLanguage,
          targetLanguage,
          speaker: member.voice_speaker,
        });

        const now = new Date().toISOString();
        const info = db
          .prepare(
            `INSERT INTO voice_messages (
              user_id, family_member_id, direction, source_language, target_language,
              original_text, translated_text, audio_base64, sarvam_models_json, latency_ms, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            req.authUser!.id,
            member.id,
            direction,
            sourceLanguage,
            targetLanguage,
            result.originalText,
            result.translatedText,
            result.audioBase64,
            JSON.stringify(result.modelsUsed),
            result.latencyMs,
            now
          );

        db.prepare('UPDATE family_members SET last_called_at = ? WHERE id = ?').run(now, member.id);

        const message = db
          .prepare('SELECT * FROM voice_messages WHERE id = ?')
          .get(Number(info.lastInsertRowid));
        res.status(201).json({ message });
      } catch (err) {
        handleSarvamError(err, res);
      }
    }
  );

  // ==================== BILL & SCAM SHIELD (DOCUMENT AI + PRISM 44ms + BULBUL) ====================
  app.get('/api/bill-shield', requireAuth, (req, res) => {
    const audits = db
      .prepare('SELECT * FROM bill_audits WHERE user_id = ? ORDER BY id DESC LIMIT 30')
      .all(req.authUser!.id);
    res.json({ audits });
  });

  app.post(
    '/api/bill-shield',
    requireAuth,
    createRateLimiter(20),
    upload.single('file'),
    async (req, res) => {
      try {
        const title =
          typeof req.body?.title === 'string' && req.body.title.trim()
            ? req.body.title.trim().slice(0, 120)
            : req.file?.originalname || 'Bill / Message Audit';

        const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
        const familyMemberId = req.body?.familyMemberId ? Number(req.body.familyMemberId) : null;

        let nativeLanguage =
          typeof req.body?.nativeLanguage === 'string' && isSupportedLanguage(req.body.nativeLanguage)
            ? req.body.nativeLanguage
            : 'hi-IN';
        let speaker: string | undefined;

        if (familyMemberId) {
          const member = db
            .prepare('SELECT id, preferred_language, voice_speaker FROM family_members WHERE id = ? AND user_id = ?')
            .get(familyMemberId, req.authUser!.id) as
            | { id: number; preferred_language: string; voice_speaker: string }
            | undefined;
          if (!member) {
            res.status(404).json({ error: 'Selected family member not found.' });
            return;
          }
          nativeLanguage = member.preferred_language;
          speaker = member.voice_speaker;
        }

        if (!text && !req.file) {
          res.status(422).json({ error: 'Upload a bill/prescription image or paste the suspicious SMS text.' });
          return;
        }

        const inputType: 'text' | 'image' | 'pdf' = req.file
          ? req.file.mimetype === 'application/pdf'
            ? 'pdf'
            : 'image'
          : 'text';

        const analysis = await sarvam.runBillShield({
          text: text || undefined,
          fileBuffer: req.file?.buffer,
          mimeType: req.file?.mimetype,
          filename: req.file?.originalname,
          nativeLanguage,
          speaker,
        });

        const now = new Date().toISOString();
        const info = db
          .prepare(
            `INSERT INTO bill_audits (
              user_id, family_member_id, title, input_type, extracted_text,
              scam_probability, overcharge_probability, verdict, prism_latency_ms,
              explanation_en, explanation_native, native_language, audio_base64, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .run(
            req.authUser!.id,
            familyMemberId,
            title,
            inputType,
            analysis.extractedText,
            analysis.risk.scamProbability,
            analysis.risk.overchargeProbability,
            analysis.risk.verdict,
            analysis.risk.latencyMs,
            analysis.explanationEn,
            analysis.explanationNative,
            nativeLanguage,
            analysis.audioBase64,
            now
          );

        const auditId = Number(info.lastInsertRowid);

        // Auto-log high-risk or caution audits into the Family Memory Vault
        if (analysis.risk.verdict !== 'SAFE') {
          db.prepare(
            `INSERT INTO family_memories (
              user_id, family_member_id, category, title, summary, source_type, source_id, created_at
            ) VALUES (?, ?, 'bill', ?, ?, 'bill_audit', ?, ?)`
          ).run(
            req.authUser!.id,
            familyMemberId,
            `${analysis.risk.verdict === 'HIGH_RISK' ? 'Scam Alert' : 'Bill Caution'}: ${title}`,
            analysis.explanationEn,
            auditId,
            now
          );
        }

        const audit = db.prepare('SELECT * FROM bill_audits WHERE id = ?').get(auditId);
        res.status(201).json({ audit, modelsUsed: analysis.modelsUsed });
      } catch (err) {
        handleSarvamError(err, res);
      }
    }
  );

  // ==================== LIVING FAMILY MEMORY & CALL-BACK VAULT ====================
  app.get('/api/memories', requireAuth, (req, res) => {
    const memories = db
      .prepare('SELECT * FROM family_memories WHERE user_id = ? ORDER BY completed ASC, id DESC LIMIT 50')
      .all(req.authUser!.id);
    res.json({ memories });
  });

  app.post('/api/memories', requireAuth, createRateLimiter(25), async (req, res) => {
    try {
      const parsed = memoryCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid memory input.' });
        return;
      }

      const d = parsed.data;
      let memberName = 'Family';
      let relationship = 'Relative';
      if (d.familyMemberId) {
        const member = db
          .prepare('SELECT id, name, relationship FROM family_members WHERE id = ? AND user_id = ?')
          .get(d.familyMemberId, req.authUser!.id) as
          | { id: number; name: string; relationship: string }
          | undefined;
        if (!member) {
          res.status(404).json({ error: 'Selected family member not found.' });
          return;
        }
        memberName = member.name;
        relationship = member.relationship;
      }

      let title = (d.title || '').trim() || `Memory with ${memberName}`;
      let category = d.category || 'general';
      let summary = d.summary.trim();
      let reminderAt = d.reminderAt || null;

      if (d.autoSummarize) {
        const ai = await sarvam.summarizeFamilyMemory({
          memberName,
          relationship,
          transcriptOrNote: summary,
        });
        title = ai.title;
        category = ai.category;
        summary = ai.summary;
        if (!reminderAt) {
          reminderAt = new Date(Date.now() + ai.suggestedFollowUpDays * 86400_000).toISOString();
        }
      }

      const now = new Date().toISOString();
      const info = db
        .prepare(
          `INSERT INTO family_memories (
            user_id, family_member_id, category, title, summary, source_type, reminder_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          req.authUser!.id,
          d.familyMemberId ?? null,
          category,
          title,
          summary,
          d.autoSummarize ? 'sarvam_105b' : 'manual',
          reminderAt,
          now
        );

      const memory = db
        .prepare('SELECT * FROM family_memories WHERE id = ?')
        .get(Number(info.lastInsertRowid));
      res.status(201).json({ memory });
    } catch (err) {
      handleSarvamError(err, res);
    }
  });

  app.patch('/api/memories/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const existing = db
      .prepare('SELECT * FROM family_memories WHERE id = ? AND user_id = ?')
      .get(id, req.authUser!.id) as Record<string, any> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Memory not found.' });
      return;
    }
    const parsed = memoryPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid update.' });
      return;
    }
    const d = parsed.data;
    db.prepare(
      'UPDATE family_memories SET completed = ?, reminder_at = ?, title = ? WHERE id = ? AND user_id = ?'
    ).run(
      d.completed !== undefined ? (d.completed ? 1 : 0) : existing.completed,
      d.reminderAt !== undefined ? d.reminderAt : existing.reminder_at,
      d.title ?? existing.title,
      id,
      req.authUser!.id
    );
    const memory = db.prepare('SELECT * FROM family_memories WHERE id = ?').get(id);
    res.json({ memory });
  });

  app.delete('/api/memories/:id', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    const info = db
      .prepare('DELETE FROM family_memories WHERE id = ? AND user_id = ?')
      .run(id, req.authUser!.id);
    if (info.changes === 0) {
      res.status(404).json({ error: 'Memory not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // ==================== STATIC PRODUCTION SPA ====================
  const distDir = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
