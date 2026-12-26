import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';
import multer from 'multer';
import { z } from 'zod';
import { createStore, type NivaStore } from './db.js';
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

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_AUDIO_MIME = new Set([
  'audio/webm',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/ogg',
  'application/octet-stream',
]);

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_AUDIO_MIME.has(file.mimetype.toLowerCase()) || file.mimetype.startsWith('audio/')) {
      cb(null, true);
      return;
    }
    cb(new Error('Unsupported audio format. Please record or upload WebM, WAV, MP3, or OGG audio.'));
  },
});

const billUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIME.has(file.mimetype.toLowerCase())) {
      cb(null, true);
      return;
    }
    cb(new Error('Unsupported file format. Upload a JPEG, PNG, or WebP bill photo, or paste the text directly.'));
  },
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
    const now = Date.now();
    if (hits.size > 500) {
      for (const [k, v] of hits.entries()) {
        if (now > v.resetAt) hits.delete(k);
      }
    }
    const key = `${req.ip || 'local'}:${req.path}`;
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
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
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
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  res.setHeader(
    'Set-Cookie',
    `niva_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isProd ? '; Secure' : ''}`
  );
}

function buildAllowedOrigins(): Set<string> {
  const set = new Set<string>([
    'http://localhost:5179',
    'http://127.0.0.1:5179',
    'http://localhost:4090',
    'http://127.0.0.1:4090',
    'https://niva-tau.vercel.app',
  ]);
  if (process.env.APP_URL) set.add(process.env.APP_URL.replace(/\/+$/, ''));
  if (process.env.VERCEL_URL) set.add(`https://${process.env.VERCEL_URL}`);
  return set;
}

export function createApp(options: { dbPath?: string; sarvam?: SarvamClient; store?: NivaStore } = {}) {
  const app = express();
  const sarvam = options.sarvam || createSarvamClient();
  const store = options.store || createStore(options.dbPath);
  const allowedOrigins = buildAllowedOrigins();

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.has(origin) || origin.endsWith('.vercel.app')) {
          cb(null, true);
          return;
        }
        cb(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '4mb' }));

  const requireAuth = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const raw = parseBearerOrCookieToken(req);
      if (!raw) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      const tokenHash = hashToken(raw);
      const row = await store.findSessionUser(tokenHash);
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
    } catch (err) {
      console.error('[niva:auth]', { route: req.path, message: err instanceof Error ? err.message : 'Auth DB error' });
      res.status(500).json({ error: 'Unable to verify session right now.' });
    }
  };

  function handleSarvamError(req: Request, err: unknown, res: Response) {
    if (err instanceof SarvamConfigError) {
      console.error('[niva:sarvam]', { route: req.path, status: err.status, code: err.code });
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    if (err instanceof SarvamUpstreamError) {
      console.error('[niva:sarvam]', {
        route: req.path,
        status: err.status,
        code: err.code,
        upstreamStatus: err.upstreamStatus,
      });
      res.status(err.status).json({ error: err.message, code: err.code });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Internal server error';
    console.error('[niva:error]', { route: req.path, status: 500, message: msg });
    res.status(500).json({ error: msg });
  }

  // ==================== HEALTH & METADATA ====================
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'niva',
      db: store.backend,
      sarvamConfigured: sarvam.isConfigured(),
      languages: SUPPORTED_LANGUAGES,
      timestamp: new Date().toISOString(),
    });
  });

  // ==================== AUTH ====================
  app.post('/api/auth/signup', createRateLimiter(20), async (req, res) => {
    try {
      const parsed = signupSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid signup input.' });
        return;
      }
      const { email, password, fullName, preferredLanguage } = parsed.data;
      const existing = await store.findUserByEmail(email);
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const now = new Date().toISOString();
      const passwordHash = hashPassword(password);
      const userId = await store.createUser({
        email,
        fullName,
        preferredLanguage,
        passwordHash,
        createdAt: now,
      });

      const { raw, hash } = generateSessionToken();
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await store.createSession({ userId, tokenHash: hash, expiresAt, createdAt: now });

      setSessionCookie(res, raw);
      res.status(201).json({
        token: raw,
        user: { id: userId, email, fullName, preferredLanguage, createdAt: now },
      });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.post('/api/auth/login', createRateLimiter(20), async (req, res) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid login input.' });
        return;
      }
      const { email, password } = parsed.data;
      const row = await store.findUserByEmail(email);
      if (!row || !verifyPassword(password, row.password_hash)) {
        res.status(401).json({ error: 'Invalid email or password.' });
        return;
      }

      const now = new Date().toISOString();
      const { raw, hash } = generateSessionToken();
      const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
      await store.createSession({ userId: row.id, tokenHash: hash, expiresAt, createdAt: now });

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
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.post('/api/auth/logout', async (req, res) => {
    try {
      const raw = parseBearerOrCookieToken(req);
      if (raw) {
        await store.deleteSession(hashToken(raw));
      }
      clearSessionCookie(res);
      res.json({ ok: true });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.authUser });
  });

  // ==================== FAMILY CIRCLE CRUD ====================
  app.get('/api/family', requireAuth, async (req, res) => {
    try {
      const members = await store.listFamily(req.authUser!.id);
      res.json({ members });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.post('/api/family', requireAuth, async (req, res) => {
    try {
      const parsed = familyMemberSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ error: parsed.error.issues[0]?.message || 'Invalid family member.' });
        return;
      }
      const d = parsed.data;
      const speaker = d.voiceSpeaker || getLanguageMeta(d.preferredLanguage).defaultSpeaker;
      const member = await store.createFamilyMember({
        userId: req.authUser!.id,
        name: d.name,
        relationship: d.relationship,
        phone: d.phone,
        preferredLanguage: d.preferredLanguage,
        voiceSpeaker: speaker,
        callCadenceDays: d.callCadenceDays,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ member });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.patch('/api/family/:id', requireAuth, async (req, res) => {
    try {
      const memberId = Number(req.params.id);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        res.status(400).json({ error: 'Invalid family member id.' });
        return;
      }
      const existing = await store.getFamilyMember(memberId, req.authUser!.id);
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
      const updated = await store.updateFamilyMember(memberId, req.authUser!.id, {
        name: d.name ?? existing.name,
        relationship: d.relationship ?? existing.relationship,
        phone: d.phone ?? existing.phone,
        preferredLanguage: d.preferredLanguage ?? existing.preferred_language,
        voiceSpeaker: d.voiceSpeaker ?? existing.voice_speaker,
        callCadenceDays: d.callCadenceDays ?? existing.call_cadence_days,
      });
      res.json({ member: updated });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.delete('/api/family/:id', requireAuth, async (req, res) => {
    try {
      const memberId = Number(req.params.id);
      if (!Number.isInteger(memberId) || memberId <= 0) {
        res.status(400).json({ error: 'Invalid family member id.' });
        return;
      }
      const deleted = await store.deleteFamilyMember(memberId, req.authUser!.id);
      if (!deleted) {
        res.status(404).json({ error: 'Family member not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  // ==================== CROSS-LANGUAGE VOICE BRIDGE ====================
  app.get('/api/voice-bridge/audio/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid voice message id.' });
        return;
      }
      const audioBase64 = await store.getVoiceMessageAudio(id, req.authUser!.id);
      if (!audioBase64) {
        res.status(404).json({ error: 'Audio clip not found.' });
        return;
      }
      res.json({ audio_base64: audioBase64 });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.get('/api/voice-bridge/:memberId', requireAuth, async (req, res) => {
    try {
      const memberId = Number(req.params.memberId);
      const member = await store.getFamilyMember(memberId, req.authUser!.id);
      if (!member) {
        res.status(404).json({ error: 'Family member not found.' });
        return;
      }
      const messages = await store.listVoiceMessages(memberId, req.authUser!.id);
      res.json({ member, messages });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.post(
    '/api/voice-bridge/:memberId',
    requireAuth,
    createRateLimiter(30),
    (req, res, next) => {
      audioUpload.single('audio')(req, res, (err) => {
        if (err) {
          res.status(422).json({ error: err instanceof Error ? err.message : 'Invalid audio file.' });
          return;
        }
        next();
      });
    },
    async (req, res) => {
      try {
        const memberId = Number(req.params.memberId);
        const member = await store.getFamilyMember(memberId, req.authUser!.id);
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
        const message = await store.createVoiceMessage({
          userId: req.authUser!.id,
          familyMemberId: member.id,
          direction,
          sourceLanguage,
          targetLanguage,
          originalText: result.originalText,
          translatedText: result.translatedText,
          audioBase64: result.audioBase64,
          modelsJson: JSON.stringify(result.modelsUsed),
          latencyMs: result.latencyMs,
          createdAt: now,
        });

        await store.touchFamilyLastCalled(member.id, now);
        res.status(201).json({ message });
      } catch (err) {
        handleSarvamError(req, err, res);
      }
    }
  );

  // ==================== BILL & SCAM SHIELD ====================
  app.get('/api/bill-shield/audio/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid audit id.' });
        return;
      }
      const audioBase64 = await store.getBillAuditAudio(id, req.authUser!.id);
      if (!audioBase64) {
        res.status(404).json({ error: 'Audio warning not found.' });
        return;
      }
      res.json({ audio_base64: audioBase64 });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.get('/api/bill-shield', requireAuth, async (req, res) => {
    try {
      const audits = await store.listBillAudits(req.authUser!.id);
      res.json({ audits });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.post(
    '/api/bill-shield',
    requireAuth,
    createRateLimiter(20),
    (req, res, next) => {
      billUpload.single('file')(req, res, (err) => {
        if (err) {
          res.status(422).json({ error: err instanceof Error ? err.message : 'Invalid image file.' });
          return;
        }
        next();
      });
    },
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
          const member = await store.getFamilyMember(familyMemberId, req.authUser!.id);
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

        const inputType: 'text' | 'image' = req.file ? 'image' : 'text';
        const analysis = await sarvam.runBillShield({
          text: text || undefined,
          fileBuffer: req.file?.buffer,
          mimeType: req.file?.mimetype,
          filename: req.file?.originalname,
          nativeLanguage,
          speaker,
        });

        const now = new Date().toISOString();
        const audit = await store.createBillAudit({
          userId: req.authUser!.id,
          familyMemberId,
          title,
          inputType,
          extractedText: analysis.extractedText,
          scamProbability: analysis.risk.scamProbability,
          overchargeProbability: analysis.risk.overchargeProbability,
          verdict: analysis.risk.verdict,
          prismLatencyMs: analysis.risk.latencyMs,
          explanationEn: analysis.explanationEn,
          explanationNative: analysis.explanationNative,
          nativeLanguage,
          audioBase64: analysis.audioBase64,
          createdAt: now,
        });

        if (analysis.risk.verdict !== 'SAFE') {
          await store.createMemory({
            userId: req.authUser!.id,
            familyMemberId,
            category: 'bill',
            title: `${analysis.risk.verdict === 'HIGH_RISK' ? 'Scam Alert' : 'Bill Caution'}: ${title}`,
            summary: analysis.explanationEn,
            sourceType: 'bill_audit',
            sourceId: audit.id,
            createdAt: now,
          });
        }

        res.status(201).json({ audit, modelsUsed: analysis.modelsUsed });
      } catch (err) {
        handleSarvamError(req, err, res);
      }
    }
  );

  // ==================== LIVING FAMILY MEMORY & CALL-BACK VAULT ====================
  app.get('/api/memories', requireAuth, async (req, res) => {
    try {
      const memories = await store.listMemories(req.authUser!.id);
      res.json({ memories });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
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
        const member = await store.getFamilyMember(d.familyMemberId, req.authUser!.id);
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

      const memory = await store.createMemory({
        userId: req.authUser!.id,
        familyMemberId: d.familyMemberId ?? null,
        category,
        title,
        summary,
        sourceType: d.autoSummarize ? 'sarvam_105b' : 'manual',
        reminderAt,
        createdAt: new Date().toISOString(),
      });
      res.status(201).json({ memory });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.patch('/api/memories/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await store.getMemory(id, req.authUser!.id);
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
      const memory = await store.updateMemory(id, req.authUser!.id, {
        completed: d.completed !== undefined ? (d.completed ? 1 : 0) : existing.completed,
        reminderAt: d.reminderAt !== undefined ? d.reminderAt : existing.reminder_at,
        title: d.title ?? existing.title,
      });
      res.json({ memory });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  app.delete('/api/memories/:id', requireAuth, async (req, res) => {
    try {
      const id = Number(req.params.id);
      const deleted = await store.deleteMemory(id, req.authUser!.id);
      if (!deleted) {
        res.status(404).json({ error: 'Memory not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      handleSarvamError(req, err, res);
    }
  });

  // ==================== STATIC PRODUCTION SPA ====================
  const distDir = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}
