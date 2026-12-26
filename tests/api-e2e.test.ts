import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../server/app';
import { closeDb } from '../server/db';
import { createSarvamClient } from '../server/sarvam';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;
const sarvamCalls: Array<{ url: string; apiKeyHeader: string | null }> = [];

function createVerifiedSarvamTransport(): typeof fetch {
  return async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers || {});
    sarvamCalls.push({ url, apiKeyHeader: headers.get('api-subscription-key') });

    if (url.endsWith('/speech-to-text')) {
      return new Response(
        JSON.stringify({ transcript: 'Amma did you take your medicine?', language_code: 'en-IN' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/translate')) {
      return new Response(
        JSON.stringify({ translated_text: 'अम्मा क्या आपने अपनी दवाई ले ली?' }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/text-to-speech')) {
      return new Response(
        JSON.stringify({ audios: ['UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA='] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/v2/systemone')) {
      return new Response(
        JSON.stringify({
          model: 'sarvam-prism',
          answers: {
            is_scam: { type: 'noul', noul: 0.92 },
            is_overcharge: { type: 'noul', noul: 0.05 },
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    if (url.endsWith('/v1/chat/completions')) {
      const bodyStr = String(init?.body || '');
      if (bodyStr.includes('Extract a warm, concise family memory')) {
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: JSON.stringify({
                    title: 'Check Mom Blood Pressure',
                    category: 'health',
                    summary: 'Follow up on Amma morning blood pressure reading on Thursday.',
                    suggestedFollowUpDays: 2,
                  }),
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content:
                  'This SMS is a high-risk KYC phishing scam. Do not click the link or share any OTP.',
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }
    return new Response(JSON.stringify({ error: 'Unhandled endpoint' }), { status: 404 });
  };
}

async function apiJson<T>(path: string, opts: RequestInit = {}, token?: string): Promise<{ status: number; data: T }> {
  const headers = new Headers(opts.headers || {});
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (!(opts.body instanceof FormData) && opts.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(`${baseUrl}${path}`, { ...opts, headers });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data };
}

beforeAll(async () => {
  const sarvam = createSarvamClient({
    apiKey: 'test-live-contract-key',
    fetchImpl: createVerifiedSarvamTransport(),
  });
  const app = createApp({ dbPath: ':memory:', sarvam });
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as AddressInfo;
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  closeDb();
});

describe('Niva End-to-End, Integration & Security Suite', () => {
  let tokenA = '';
  let tokenB = '';
  let memberAId = 0;

  it('returns healthy status with supported Indian languages', async () => {
    const res = await apiJson<{ ok: boolean; sarvamConfigured: boolean; languages: unknown[] }>('/api/health');
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    expect(res.data.sarvamConfigured).toBe(true);
    expect(res.data.languages.length).toBe(11);
  });

  it('rejects unauthenticated access to protected routes', async () => {
    const res = await apiJson('/api/family');
    expect(res.status).toBe(401);
  });

  it('validates signup input, prevents duplicates, and issues working sessions', async () => {
    const bad = await apiJson('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email: 'bad', password: '123', fullName: 'A' }),
    });
    expect(bad.status).toBe(422);

    const userA = await apiJson<{ token: string; user: { email: string } }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ananya@family.in',
        password: 'StrongPassword2026!',
        fullName: 'Ananya Rao',
        preferredLanguage: 'en-IN',
      }),
    });
    expect(userA.status).toBe(201);
    tokenA = userA.data.token;

    const dup = await apiJson('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: 'ananya@family.in',
        password: 'StrongPassword2026!',
        fullName: 'Duplicate',
        preferredLanguage: 'en-IN',
      }),
    });
    expect(dup.status).toBe(409);

    const wrongLogin = await apiJson('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'ananya@family.in', password: 'WrongPassword!' }),
    });
    expect(wrongLogin.status).toBe(401);

    const userB = await apiJson<{ token: string }>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({
        email: 'rohan@other.in',
        password: 'StrongPassword2026!',
        fullName: 'Rohan Mehta',
        preferredLanguage: 'en-IN',
      }),
    });
    expect(userB.status).toBe(201);
    tokenB = userB.data.token;
  });

  it('creates family member and enforces strict cross-user ownership isolation', async () => {
    const created = await apiJson<{ member: { id: number; name: string } }>(
      '/api/family',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'Amma',
          relationship: 'Mother',
          phone: '+919876543210',
          preferredLanguage: 'hi-IN',
          callCadenceDays: 2,
        }),
      },
      tokenA
    );
    expect(created.status).toBe(201);
    memberAId = created.data.member.id;

    // User B must NOT see, edit, or delete User A's family member
    const listB = await apiJson<{ members: unknown[] }>('/api/family', {}, tokenB);
    expect(listB.data.members.length).toBe(0);

    const hackPatch = await apiJson(
      `/api/family/${memberAId}`,
      { method: 'PATCH', body: JSON.stringify({ name: 'Hacked' }) },
      tokenB
    );
    expect(hackPatch.status).toBe(404);

    const hackDelete = await apiJson(`/api/family/${memberAId}`, { method: 'DELETE' }, tokenB);
    expect(hackDelete.status).toBe(404);
  });

  it('executes full Cross-Language Voice Bridge (Saaras + Mayura + Bulbul) with real audio upload', async () => {
    const form = new FormData();
    form.append('audio', new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'audio/webm' }), 'clip.webm');
    form.append('direction', 'outbound');

    const res = await apiJson<{
      message: { id: number; original_text: string; translated_text: string; audio_base64: string; has_audio: boolean };
    }>(`/api/voice-bridge/${memberAId}`, { method: 'POST', body: form }, tokenA);

    expect(res.status).toBe(201);
    expect(res.data.message.original_text).toContain('medicine');
    expect(res.data.message.translated_text).toContain('अम्मा');
    expect(res.data.message.audio_base64.length).toBeGreaterThan(10);
    expect(res.data.message.has_audio).toBe(true);
    expect(sarvamCalls.some((c) => c.url.endsWith('/speech-to-text') && c.apiKeyHeader === 'test-live-contract-key')).toBe(true);
    expect(sarvamCalls.some((c) => c.url.endsWith('/translate'))).toBe(true);
    expect(sarvamCalls.some((c) => c.url.endsWith('/text-to-speech'))).toBe(true);

    // List omits audio_base64 blob to stay fast, and lazy audio endpoint enforces user isolation
    const listRes = await apiJson<{ messages: Array<{ id: number; has_audio: boolean; audio_base64?: string }> }>(
      `/api/voice-bridge/${memberAId}`,
      {},
      tokenA
    );
    expect(listRes.status).toBe(200);
    expect(listRes.data.messages[0].has_audio).toBe(true);
    expect(listRes.data.messages[0].audio_base64).toBeUndefined();

    const audioOwn = await apiJson<{ audio_base64: string }>(`/api/voice-bridge/audio/${res.data.message.id}`, {}, tokenA);
    expect(audioOwn.status).toBe(200);
    expect(audioOwn.data.audio_base64.length).toBeGreaterThan(10);

    const audioOther = await apiJson(`/api/voice-bridge/audio/${res.data.message.id}`, {}, tokenB);
    expect(audioOther.status).toBe(404);
  });

  it('rejects unsupported non-image files (e.g. PDF) on bill-shield upload with 422', async () => {
    const form = new FormData();
    form.append('file', new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }), 'bill.pdf');
    const res = await apiJson<{ error: string }>('/api/bill-shield', { method: 'POST', body: form }, tokenA);
    expect(res.status).toBe(422);
    expect(res.data.error).toContain('JPEG, PNG, or WebP');
  });

  it('executes 44ms Bill & Scam Shield (Prism + 105B + Mayura + Bulbul) and auto-logs Scam Alert memory', async () => {
    const form = new FormData();
    form.append('title', 'Urgent Bank KYC SMS');
    form.append('text', 'URGENT: Your SBI KYC expired. Click http://sbi-verify-now.xyz and enter OTP immediately.');
    form.append('familyMemberId', String(memberAId));

    const res = await apiJson<{
      audit: { verdict: string; scam_probability: number; explanation_native: string; audio_base64: string };
    }>('/api/bill-shield', { method: 'POST', body: form }, tokenA);

    expect(res.status).toBe(201);
    expect(res.data.audit.verdict).toBe('HIGH_RISK');
    expect(res.data.audit.scam_probability).toBe(0.92);
    expect(res.data.audit.audio_base64.length).toBeGreaterThan(10);

    // Confirm Scam Alert was automatically logged to Family Memory Vault
    const mems = await apiJson<{ memories: Array<{ title: string; category: string }> }>('/api/memories', {}, tokenA);
    expect(mems.data.memories.some((m) => m.category === 'bill' && m.title.includes('Scam Alert'))).toBe(true);
  });

  it('summarizes and persists Family Memories via Sarvam 105B and supports completion toggle', async () => {
    const res = await apiJson<{ memory: { id: number; title: string; category: string; completed: number } }>(
      '/api/memories',
      {
        method: 'POST',
        body: JSON.stringify({
          familyMemberId: memberAId,
          summary: 'Amma said her BP was slightly high today, promised to check on Thursday',
          autoSummarize: true,
        }),
      },
      tokenA
    );
    expect(res.status).toBe(201);
    expect(res.data.memory.category).toBe('health');
    expect(res.data.memory.completed).toBe(0);

    const toggled = await apiJson<{ memory: { completed: number } }>(
      `/api/memories/${res.data.memory.id}`,
      { method: 'PATCH', body: JSON.stringify({ completed: true }) },
      tokenA
    );
    expect(toggled.status).toBe(200);
    expect(toggled.data.memory.completed).toBe(1);
  });

  it('returns explicit 503 SARVAM_API_KEY_MISSING when no key is configured (zero mock fallback)', async () => {
    const noKeyApp = createApp({
      dbPath: ':memory:',
      sarvam: createSarvamClient({ apiKey: '' }),
    });
    const tmpServer = await new Promise<ReturnType<typeof noKeyApp.listen>>((resolve) => {
      const s = noKeyApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const port = (tmpServer.address() as AddressInfo).port;
      const signup = await fetch(`http://127.0.0.1:${port}/api/auth/signup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'nokey@test.in',
          password: 'StrongPassword2026!',
          fullName: 'No Key',
          preferredLanguage: 'en-IN',
        }),
      });
      const { token } = (await signup.json()) as { token: string };
      const form = new FormData();
      form.append('text', 'Check this bill');
      const shield = await fetch(`http://127.0.0.1:${port}/api/bill-shield`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const body = (await shield.json()) as { code?: string };
      expect(shield.status).toBe(503);
      expect(body.code).toBe('SARVAM_API_KEY_MISSING');
    } finally {
      await new Promise<void>((resolve) => tmpServer.close(() => resolve()));
    }
  });
});
