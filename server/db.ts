import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { neon } from '@neondatabase/serverless';

export interface DbUser {
  id: number;
  email: string;
  full_name: string;
  preferred_language: string;
  password_hash: string;
  created_at: string;
}

export interface DbSessionUser {
  id: number;
  email: string;
  full_name: string;
  preferred_language: string;
  created_at: string;
  expires_at: string;
}

export interface DbFamilyMember {
  id: number;
  user_id: number;
  name: string;
  relationship: string;
  phone: string;
  preferred_language: string;
  voice_speaker: string;
  call_cadence_days: number;
  last_called_at: string | null;
  created_at: string;
}

export interface DbVoiceMessage {
  id: number;
  user_id: number;
  family_member_id: number;
  direction: 'outbound' | 'inbound';
  source_language: string;
  target_language: string;
  original_text: string;
  translated_text: string;
  audio_base64?: string;
  has_audio: boolean;
  sarvam_models_json: string;
  latency_ms: number;
  created_at: string;
}

export interface DbBillAudit {
  id: number;
  user_id: number;
  family_member_id: number | null;
  title: string;
  input_type: 'text' | 'image';
  extracted_text: string;
  scam_probability: number;
  overcharge_probability: number;
  verdict: 'SAFE' | 'CAUTION' | 'HIGH_RISK';
  prism_latency_ms: number;
  explanation_en: string;
  explanation_native: string;
  native_language: string;
  audio_base64?: string;
  has_audio: boolean;
  created_at: string;
}

export interface DbMemory {
  id: number;
  user_id: number;
  family_member_id: number | null;
  category: 'health' | 'recipe' | 'story' | 'bill' | 'promise' | 'general';
  title: string;
  summary: string;
  source_type: string;
  source_id: number | null;
  reminder_at: string | null;
  completed: number;
  created_at: string;
}

export interface NivaStore {
  backend: 'neon-postgres' | 'sqlite';
  findUserByEmail(email: string): Promise<DbUser | undefined>;
  createUser(p: {
    email: string;
    fullName: string;
    preferredLanguage: string;
    passwordHash: string;
    createdAt: string;
  }): Promise<number>;
  createSession(p: {
    userId: number;
    tokenHash: string;
    expiresAt: string;
    createdAt: string;
  }): Promise<void>;
  findSessionUser(tokenHash: string): Promise<DbSessionUser | undefined>;
  deleteSession(tokenHash: string): Promise<void>;

  listFamily(userId: number): Promise<DbFamilyMember[]>;
  getFamilyMember(id: number, userId: number): Promise<DbFamilyMember | undefined>;
  createFamilyMember(p: {
    userId: number;
    name: string;
    relationship: string;
    phone: string;
    preferredLanguage: string;
    voiceSpeaker: string;
    callCadenceDays: number;
    createdAt: string;
  }): Promise<DbFamilyMember>;
  updateFamilyMember(
    id: number,
    userId: number,
    p: {
      name: string;
      relationship: string;
      phone: string;
      preferredLanguage: string;
      voiceSpeaker: string;
      callCadenceDays: number;
    }
  ): Promise<DbFamilyMember | undefined>;
  deleteFamilyMember(id: number, userId: number): Promise<boolean>;
  touchFamilyLastCalled(id: number, iso: string): Promise<void>;

  listVoiceMessages(memberId: number, userId: number): Promise<DbVoiceMessage[]>;
  getVoiceMessageAudio(id: number, userId: number): Promise<string | null>;
  createVoiceMessage(p: {
    userId: number;
    familyMemberId: number;
    direction: 'outbound' | 'inbound';
    sourceLanguage: string;
    targetLanguage: string;
    originalText: string;
    translatedText: string;
    audioBase64: string;
    modelsJson: string;
    latencyMs: number;
    createdAt: string;
  }): Promise<DbVoiceMessage>;

  listBillAudits(userId: number): Promise<DbBillAudit[]>;
  getBillAuditAudio(id: number, userId: number): Promise<string | null>;
  createBillAudit(p: {
    userId: number;
    familyMemberId: number | null;
    title: string;
    inputType: 'text' | 'image';
    extractedText: string;
    scamProbability: number;
    overchargeProbability: number;
    verdict: 'SAFE' | 'CAUTION' | 'HIGH_RISK';
    prismLatencyMs: number;
    explanationEn: string;
    explanationNative: string;
    nativeLanguage: string;
    audioBase64: string;
    createdAt: string;
  }): Promise<DbBillAudit>;

  listMemories(userId: number): Promise<DbMemory[]>;
  getMemory(id: number, userId: number): Promise<DbMemory | undefined>;
  createMemory(p: {
    userId: number;
    familyMemberId: number | null;
    category: DbMemory['category'];
    title: string;
    summary: string;
    sourceType: string;
    sourceId?: number | null;
    reminderAt?: string | null;
    createdAt: string;
  }): Promise<DbMemory>;
  updateMemory(
    id: number,
    userId: number,
    p: { completed: number; reminderAt: string | null; title: string }
  ): Promise<DbMemory | undefined>;
  deleteMemory(id: number, userId: number): Promise<boolean>;
  close(): void;
}

// ==================== NEON POSTGRES STORE ====================
function createPostgresStore(databaseUrl: string): NivaStore {
  const sql = neon(databaseUrl);
  let schemaPromise: Promise<void> | null = null;

  async function ensureSchema(): Promise<void> {
    if (!schemaPromise) {
      schemaPromise = (async () => {
        await sql`
          CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            email TEXT NOT NULL UNIQUE,
            full_name TEXT NOT NULL,
            preferred_language TEXT NOT NULL DEFAULT 'en-IN',
            password_hash TEXT NOT NULL,
            created_at TEXT NOT NULL
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS sessions (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at TEXT NOT NULL,
            created_at TEXT NOT NULL
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS family_members (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            relationship TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            preferred_language TEXT NOT NULL DEFAULT 'hi-IN',
            voice_speaker TEXT NOT NULL DEFAULT 'ritu',
            call_cadence_days INTEGER NOT NULL DEFAULT 3,
            last_called_at TEXT,
            created_at TEXT NOT NULL
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS voice_messages (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            family_member_id INTEGER NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
            direction TEXT NOT NULL,
            source_language TEXT NOT NULL,
            target_language TEXT NOT NULL,
            original_text TEXT NOT NULL,
            translated_text TEXT NOT NULL,
            audio_base64 TEXT NOT NULL DEFAULT '',
            sarvam_models_json TEXT NOT NULL DEFAULT '[]',
            latency_ms INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS bill_audits (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            input_type TEXT NOT NULL,
            extracted_text TEXT NOT NULL,
            scam_probability DOUBLE PRECISION NOT NULL,
            overcharge_probability DOUBLE PRECISION NOT NULL,
            verdict TEXT NOT NULL,
            prism_latency_ms INTEGER NOT NULL DEFAULT 0,
            explanation_en TEXT NOT NULL,
            explanation_native TEXT NOT NULL,
            native_language TEXT NOT NULL,
            audio_base64 TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
          )
        `;
        await sql`
          CREATE TABLE IF NOT EXISTS family_memories (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            summary TEXT NOT NULL,
            source_type TEXT NOT NULL DEFAULT 'manual',
            source_id INTEGER,
            reminder_at TEXT,
            completed INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
          )
        `;
        await sql`CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash)`;
        await sql`CREATE INDEX IF NOT EXISTS idx_family_user ON family_members(user_id)`;
        await sql`CREATE INDEX IF NOT EXISTS idx_voice_member ON voice_messages(family_member_id)`;
        await sql`CREATE INDEX IF NOT EXISTS idx_audits_user ON bill_audits(user_id)`;
        await sql`CREATE INDEX IF NOT EXISTS idx_memories_user ON family_memories(user_id)`;
      })();
    }
    await schemaPromise;
  }

  return {
    backend: 'neon-postgres',
    async findUserByEmail(email) {
      await ensureSchema();
      const rows = (await sql`SELECT * FROM users WHERE email = ${email} LIMIT 1`) as DbUser[];
      return rows[0];
    },
    async createUser(p) {
      await ensureSchema();
      const rows = (await sql`
        INSERT INTO users (email, full_name, preferred_language, password_hash, created_at)
        VALUES (${p.email}, ${p.fullName}, ${p.preferredLanguage}, ${p.passwordHash}, ${p.createdAt})
        RETURNING id
      `) as Array<{ id: number }>;
      return Number(rows[0].id);
    },
    async createSession(p) {
      await ensureSchema();
      await sql`
        INSERT INTO sessions (user_id, token_hash, expires_at, created_at)
        VALUES (${p.userId}, ${p.tokenHash}, ${p.expiresAt}, ${p.createdAt})
      `;
    },
    async findSessionUser(tokenHash) {
      await ensureSchema();
      const rows = (await sql`
        SELECT u.id, u.email, u.full_name, u.preferred_language, u.created_at, s.expires_at
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ${tokenHash}
        LIMIT 1
      `) as DbSessionUser[];
      return rows[0];
    },
    async deleteSession(tokenHash) {
      await ensureSchema();
      await sql`DELETE FROM sessions WHERE token_hash = ${tokenHash}`;
    },
    async listFamily(userId) {
      await ensureSchema();
      return (await sql`SELECT * FROM family_members WHERE user_id = ${userId} ORDER BY id DESC`) as DbFamilyMember[];
    },
    async getFamilyMember(id, userId) {
      await ensureSchema();
      const rows = (await sql`SELECT * FROM family_members WHERE id = ${id} AND user_id = ${userId} LIMIT 1`) as DbFamilyMember[];
      return rows[0];
    },
    async createFamilyMember(p) {
      await ensureSchema();
      const rows = (await sql`
        INSERT INTO family_members (user_id, name, relationship, phone, preferred_language, voice_speaker, call_cadence_days, created_at)
        VALUES (${p.userId}, ${p.name}, ${p.relationship}, ${p.phone}, ${p.preferredLanguage}, ${p.voiceSpeaker}, ${p.callCadenceDays}, ${p.createdAt})
        RETURNING *
      `) as DbFamilyMember[];
      return rows[0];
    },
    async updateFamilyMember(id, userId, p) {
      await ensureSchema();
      const rows = (await sql`
        UPDATE family_members
        SET name = ${p.name}, relationship = ${p.relationship}, phone = ${p.phone},
            preferred_language = ${p.preferredLanguage}, voice_speaker = ${p.voiceSpeaker},
            call_cadence_days = ${p.callCadenceDays}
        WHERE id = ${id} AND user_id = ${userId}
        RETURNING *
      `) as DbFamilyMember[];
      return rows[0];
    },
    async deleteFamilyMember(id, userId) {
      await ensureSchema();
      const rows = (await sql`DELETE FROM family_members WHERE id = ${id} AND user_id = ${userId} RETURNING id`) as Array<{ id: number }>;
      return rows.length > 0;
    },
    async touchFamilyLastCalled(id, iso) {
      await ensureSchema();
      await sql`UPDATE family_members SET last_called_at = ${iso} WHERE id = ${id}`;
    },
    async listVoiceMessages(memberId, userId) {
      await ensureSchema();
      const rows = (await sql`
        SELECT id, user_id, family_member_id, direction, source_language, target_language,
               original_text, translated_text, sarvam_models_json, latency_ms, created_at,
               (length(audio_base64) > 0) AS has_audio
        FROM voice_messages
        WHERE family_member_id = ${memberId} AND user_id = ${userId}
        ORDER BY id DESC LIMIT 40
      `) as DbVoiceMessage[];
      return rows.map((r) => ({ ...r, has_audio: Boolean(r.has_audio) }));
    },
    async getVoiceMessageAudio(id, userId) {
      await ensureSchema();
      const rows = (await sql`SELECT audio_base64 FROM voice_messages WHERE id = ${id} AND user_id = ${userId} LIMIT 1`) as Array<{ audio_base64: string }>;
      return rows[0]?.audio_base64 || null;
    },
    async createVoiceMessage(p) {
      await ensureSchema();
      const rows = (await sql`
        INSERT INTO voice_messages (
          user_id, family_member_id, direction, source_language, target_language,
          original_text, translated_text, audio_base64, sarvam_models_json, latency_ms, created_at
        ) VALUES (
          ${p.userId}, ${p.familyMemberId}, ${p.direction}, ${p.sourceLanguage}, ${p.targetLanguage},
          ${p.originalText}, ${p.translatedText}, ${p.audioBase64}, ${p.modelsJson}, ${p.latencyMs}, ${p.createdAt}
        )
        RETURNING *
      `) as Array<DbVoiceMessage & { audio_base64: string }>;
      return { ...rows[0], has_audio: Boolean(rows[0].audio_base64) };
    },
    async listBillAudits(userId) {
      await ensureSchema();
      const rows = (await sql`
        SELECT id, user_id, family_member_id, title, input_type, extracted_text,
               scam_probability, overcharge_probability, verdict, prism_latency_ms,
               explanation_en, explanation_native, native_language, created_at,
               (length(audio_base64) > 0) AS has_audio
        FROM bill_audits
        WHERE user_id = ${userId}
        ORDER BY id DESC LIMIT 30
      `) as DbBillAudit[];
      return rows.map((r) => ({ ...r, has_audio: Boolean(r.has_audio) }));
    },
    async getBillAuditAudio(id, userId) {
      await ensureSchema();
      const rows = (await sql`SELECT audio_base64 FROM bill_audits WHERE id = ${id} AND user_id = ${userId} LIMIT 1`) as Array<{ audio_base64: string }>;
      return rows[0]?.audio_base64 || null;
    },
    async createBillAudit(p) {
      await ensureSchema();
      const rows = (await sql`
        INSERT INTO bill_audits (
          user_id, family_member_id, title, input_type, extracted_text,
          scam_probability, overcharge_probability, verdict, prism_latency_ms,
          explanation_en, explanation_native, native_language, audio_base64, created_at
        ) VALUES (
          ${p.userId}, ${p.familyMemberId}, ${p.title}, ${p.inputType}, ${p.extractedText},
          ${p.scamProbability}, ${p.overchargeProbability}, ${p.verdict}, ${p.prismLatencyMs},
          ${p.explanationEn}, ${p.explanationNative}, ${p.nativeLanguage}, ${p.audioBase64}, ${p.createdAt}
        )
        RETURNING *
      `) as Array<DbBillAudit & { audio_base64: string }>;
      return { ...rows[0], has_audio: Boolean(rows[0].audio_base64) };
    },
    async listMemories(userId) {
      await ensureSchema();
      return (await sql`
        SELECT * FROM family_memories WHERE user_id = ${userId}
        ORDER BY completed ASC, id DESC LIMIT 50
      `) as DbMemory[];
    },
    async getMemory(id, userId) {
      await ensureSchema();
      const rows = (await sql`SELECT * FROM family_memories WHERE id = ${id} AND user_id = ${userId} LIMIT 1`) as DbMemory[];
      return rows[0];
    },
    async createMemory(p) {
      await ensureSchema();
      const rows = (await sql`
        INSERT INTO family_memories (
          user_id, family_member_id, category, title, summary, source_type, source_id, reminder_at, created_at
        ) VALUES (
          ${p.userId}, ${p.familyMemberId}, ${p.category}, ${p.title}, ${p.summary},
          ${p.sourceType}, ${p.sourceId ?? null}, ${p.reminderAt ?? null}, ${p.createdAt}
        )
        RETURNING *
      `) as DbMemory[];
      return rows[0];
    },
    async updateMemory(id, userId, p) {
      await ensureSchema();
      const rows = (await sql`
        UPDATE family_memories
        SET completed = ${p.completed}, reminder_at = ${p.reminderAt}, title = ${p.title}
        WHERE id = ${id} AND user_id = ${userId}
        RETURNING *
      `) as DbMemory[];
      return rows[0];
    },
    async deleteMemory(id, userId) {
      await ensureSchema();
      const rows = (await sql`DELETE FROM family_memories WHERE id = ${id} AND user_id = ${userId} RETURNING id`) as Array<{ id: number }>;
      return rows.length > 0;
    },
    close() {
      // HTTP serverless driver requires no explicit teardown
    },
  };
}

// ==================== SQLITE LOCAL / TEST STORE ====================
let sqliteDbInstance: DatabaseSync | null = null;
let currentSqlitePath: string | null = null;

function openSqlite(targetPath: string): DatabaseSync {
  if (sqliteDbInstance && currentSqlitePath === targetPath) {
    return sqliteDbInstance;
  }
  if (sqliteDbInstance) {
    try {
      sqliteDbInstance.close();
    } catch {
      // ignore
    }
    sqliteDbInstance = null;
  }
  if (targetPath !== ':memory:') {
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  }
  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  if (targetPath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      preferred_language TEXT NOT NULL DEFAULT 'en-IN',
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS family_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      relationship TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      preferred_language TEXT NOT NULL DEFAULT 'hi-IN',
      voice_speaker TEXT NOT NULL DEFAULT 'ritu',
      call_cadence_days INTEGER NOT NULL DEFAULT 3,
      last_called_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS voice_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_member_id INTEGER NOT NULL REFERENCES family_members(id) ON DELETE CASCADE,
      direction TEXT NOT NULL CHECK(direction IN ('outbound', 'inbound')),
      source_language TEXT NOT NULL,
      target_language TEXT NOT NULL,
      original_text TEXT NOT NULL,
      translated_text TEXT NOT NULL,
      audio_base64 TEXT NOT NULL DEFAULT '',
      sarvam_models_json TEXT NOT NULL DEFAULT '[]',
      latency_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bill_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
      title TEXT NOT NULL,
      input_type TEXT NOT NULL CHECK(input_type IN ('text', 'image')),
      extracted_text TEXT NOT NULL,
      scam_probability REAL NOT NULL,
      overcharge_probability REAL NOT NULL,
      verdict TEXT NOT NULL CHECK(verdict IN ('SAFE', 'CAUTION', 'HIGH_RISK')),
      prism_latency_ms INTEGER NOT NULL DEFAULT 0,
      explanation_en TEXT NOT NULL,
      explanation_native TEXT NOT NULL,
      native_language TEXT NOT NULL,
      audio_base64 TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS family_memories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      family_member_id INTEGER REFERENCES family_members(id) ON DELETE SET NULL,
      category TEXT NOT NULL CHECK(category IN ('health', 'recipe', 'story', 'bill', 'promise', 'general')),
      title TEXT NOT NULL,
      summary TEXT NOT NULL,
      source_type TEXT NOT NULL DEFAULT 'manual',
      source_id INTEGER,
      reminder_at TEXT,
      completed INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_token ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_family_user ON family_members(user_id);
    CREATE INDEX IF NOT EXISTS idx_voice_member ON voice_messages(family_member_id);
    CREATE INDEX IF NOT EXISTS idx_audits_user ON bill_audits(user_id);
    CREATE INDEX IF NOT EXISTS idx_memories_user ON family_memories(user_id);
  `);
  sqliteDbInstance = db;
  currentSqlitePath = targetPath;
  return db;
}

function createSqliteStore(targetPath: string): NivaStore {
  const db = openSqlite(targetPath);

  return {
    backend: 'sqlite',
    async findUserByEmail(email) {
      return db.prepare('SELECT * FROM users WHERE email = ?').get(email) as DbUser | undefined;
    },
    async createUser(p) {
      const info = db
        .prepare('INSERT INTO users (email, full_name, preferred_language, password_hash, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(p.email, p.fullName, p.preferredLanguage, p.passwordHash, p.createdAt);
      return Number(info.lastInsertRowid);
    },
    async createSession(p) {
      db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
        p.userId,
        p.tokenHash,
        p.expiresAt,
        p.createdAt
      );
    },
    async findSessionUser(tokenHash) {
      return db
        .prepare(
          `SELECT u.id, u.email, u.full_name, u.preferred_language, u.created_at, s.expires_at
           FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?`
        )
        .get(tokenHash) as DbSessionUser | undefined;
    },
    async deleteSession(tokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    },
    async listFamily(userId) {
      return db.prepare('SELECT * FROM family_members WHERE user_id = ? ORDER BY id DESC').all(userId) as unknown as DbFamilyMember[];
    },
    async getFamilyMember(id, userId) {
      return db.prepare('SELECT * FROM family_members WHERE id = ? AND user_id = ?').get(id, userId) as DbFamilyMember | undefined;
    },
    async createFamilyMember(p) {
      const info = db
        .prepare(
          `INSERT INTO family_members (user_id, name, relationship, phone, preferred_language, voice_speaker, call_cadence_days, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(p.userId, p.name, p.relationship, p.phone, p.preferredLanguage, p.voiceSpeaker, p.callCadenceDays, p.createdAt);
      return db.prepare('SELECT * FROM family_members WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as DbFamilyMember;
    },
    async updateFamilyMember(id, userId, p) {
      db.prepare(
        `UPDATE family_members SET name = ?, relationship = ?, phone = ?, preferred_language = ?, voice_speaker = ?, call_cadence_days = ?
         WHERE id = ? AND user_id = ?`
      ).run(p.name, p.relationship, p.phone, p.preferredLanguage, p.voiceSpeaker, p.callCadenceDays, id, userId);
      return db.prepare('SELECT * FROM family_members WHERE id = ? AND user_id = ?').get(id, userId) as DbFamilyMember | undefined;
    },
    async deleteFamilyMember(id, userId) {
      return db.prepare('DELETE FROM family_members WHERE id = ? AND user_id = ?').run(id, userId).changes > 0;
    },
    async touchFamilyLastCalled(id, iso) {
      db.prepare('UPDATE family_members SET last_called_at = ? WHERE id = ?').run(iso, id);
    },
    async listVoiceMessages(memberId, userId) {
      const rows = db
        .prepare(
          `SELECT id, user_id, family_member_id, direction, source_language, target_language,
                  original_text, translated_text, sarvam_models_json, latency_ms, created_at,
                  (length(audio_base64) > 0) AS has_audio
           FROM voice_messages WHERE family_member_id = ? AND user_id = ? ORDER BY id DESC LIMIT 40`
        )
        .all(memberId, userId) as unknown as Array<Omit<DbVoiceMessage, 'has_audio'> & { has_audio: number }>;
      return rows.map((r) => ({ ...r, has_audio: Boolean(r.has_audio) }));
    },
    async getVoiceMessageAudio(id, userId) {
      const row = db
        .prepare('SELECT audio_base64 FROM voice_messages WHERE id = ? AND user_id = ?')
        .get(id, userId) as { audio_base64: string } | undefined;
      return row?.audio_base64 || null;
    },
    async createVoiceMessage(p) {
      const info = db
        .prepare(
          `INSERT INTO voice_messages (
            user_id, family_member_id, direction, source_language, target_language,
            original_text, translated_text, audio_base64, sarvam_models_json, latency_ms, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          p.userId,
          p.familyMemberId,
          p.direction,
          p.sourceLanguage,
          p.targetLanguage,
          p.originalText,
          p.translatedText,
          p.audioBase64,
          p.modelsJson,
          p.latencyMs,
          p.createdAt
        );
      const row = db.prepare('SELECT * FROM voice_messages WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as DbVoiceMessage & { audio_base64: string };
      return { ...row, has_audio: Boolean(row.audio_base64) };
    },
    async listBillAudits(userId) {
      const rows = db
        .prepare(
          `SELECT id, user_id, family_member_id, title, input_type, extracted_text,
                  scam_probability, overcharge_probability, verdict, prism_latency_ms,
                  explanation_en, explanation_native, native_language, created_at,
                  (length(audio_base64) > 0) AS has_audio
           FROM bill_audits WHERE user_id = ? ORDER BY id DESC LIMIT 30`
        )
        .all(userId) as unknown as Array<Omit<DbBillAudit, 'has_audio'> & { has_audio: number }>;
      return rows.map((r) => ({ ...r, has_audio: Boolean(r.has_audio) }));
    },
    async getBillAuditAudio(id, userId) {
      const row = db
        .prepare('SELECT audio_base64 FROM bill_audits WHERE id = ? AND user_id = ?')
        .get(id, userId) as { audio_base64: string } | undefined;
      return row?.audio_base64 || null;
    },
    async createBillAudit(p) {
      const info = db
        .prepare(
          `INSERT INTO bill_audits (
            user_id, family_member_id, title, input_type, extracted_text,
            scam_probability, overcharge_probability, verdict, prism_latency_ms,
            explanation_en, explanation_native, native_language, audio_base64, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          p.userId,
          p.familyMemberId,
          p.title,
          p.inputType,
          p.extractedText,
          p.scamProbability,
          p.overchargeProbability,
          p.verdict,
          p.prismLatencyMs,
          p.explanationEn,
          p.explanationNative,
          p.nativeLanguage,
          p.audioBase64,
          p.createdAt
        );
      const row = db.prepare('SELECT * FROM bill_audits WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as DbBillAudit & { audio_base64: string };
      return { ...row, has_audio: Boolean(row.audio_base64) };
    },
    async listMemories(userId) {
      return db
        .prepare('SELECT * FROM family_memories WHERE user_id = ? ORDER BY completed ASC, id DESC LIMIT 50')
        .all(userId) as unknown as DbMemory[];
    },
    async getMemory(id, userId) {
      return db.prepare('SELECT * FROM family_memories WHERE id = ? AND user_id = ?').get(id, userId) as DbMemory | undefined;
    },
    async createMemory(p) {
      const info = db
        .prepare(
          `INSERT INTO family_memories (
            user_id, family_member_id, category, title, summary, source_type, source_id, reminder_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(p.userId, p.familyMemberId, p.category, p.title, p.summary, p.sourceType, p.sourceId ?? null, p.reminderAt ?? null, p.createdAt);
      return db.prepare('SELECT * FROM family_memories WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as DbMemory;
    },
    async updateMemory(id, userId, p) {
      db.prepare('UPDATE family_memories SET completed = ?, reminder_at = ?, title = ? WHERE id = ? AND user_id = ?').run(
        p.completed,
        p.reminderAt,
        p.title,
        id,
        userId
      );
      return db.prepare('SELECT * FROM family_memories WHERE id = ? AND user_id = ?').get(id, userId) as DbMemory | undefined;
    },
    async deleteMemory(id, userId) {
      return db.prepare('DELETE FROM family_memories WHERE id = ? AND user_id = ?').run(id, userId).changes > 0;
    },
    close() {
      closeDb();
    },
  };
}

export function createStore(customPath?: string): NivaStore {
  const databaseUrl = (process.env.DATABASE_URL || '').trim();
  if (!customPath && databaseUrl) {
    return createPostgresStore(databaseUrl);
  }
  const targetPath = customPath || process.env.NIVA_DB_PATH || path.join(process.cwd(), 'data', 'niva.sqlite');
  return createSqliteStore(targetPath);
}

export function closeDb(): void {
  if (sqliteDbInstance) {
    try {
      sqliteDbInstance.close();
    } catch {
      // ignore
    }
    sqliteDbInstance = null;
    currentSqlitePath = null;
  }
}
