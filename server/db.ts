import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

let dbInstance: DatabaseSync | null = null;
let currentPath: string | null = null;

export function getDb(customPath?: string): DatabaseSync {
  const defaultPath =
    process.env.VERCEL === '1'
      ? path.join('/tmp', 'niva.sqlite')
      : path.join(process.cwd(), 'data', 'niva.sqlite');
  const targetPath = customPath || process.env.NIVA_DB_PATH || defaultPath;

  if (dbInstance && currentPath === targetPath) {
    return dbInstance;
  }

  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore close error
    }
    dbInstance = null;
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
      voice_speaker TEXT NOT NULL DEFAULT 'anushka',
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
      input_type TEXT NOT NULL CHECK(input_type IN ('text', 'image', 'pdf')),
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

  dbInstance = db;
  currentPath = targetPath;
  return db;
}

export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
    dbInstance = null;
    currentPath = null;
  }
}
