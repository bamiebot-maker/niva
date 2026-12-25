export interface LanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
  defaultSpeaker: string;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  preferredLanguage: string;
  createdAt: string;
}

export interface FamilyMember {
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

export interface VoiceMessage {
  id: number;
  family_member_id: number;
  direction: 'outbound' | 'inbound';
  source_language: string;
  target_language: string;
  original_text: string;
  translated_text: string;
  audio_base64: string;
  sarvam_models_json: string;
  latency_ms: number;
  created_at: string;
}

export interface BillAudit {
  id: number;
  family_member_id: number | null;
  title: string;
  input_type: 'text' | 'image' | 'pdf';
  extracted_text: string;
  scam_probability: number;
  overcharge_probability: number;
  verdict: 'SAFE' | 'CAUTION' | 'HIGH_RISK';
  prism_latency_ms: number;
  explanation_en: string;
  explanation_native: string;
  native_language: string;
  audio_base64: string;
  created_at: string;
}

export interface FamilyMemory {
  id: number;
  family_member_id: number | null;
  category: 'health' | 'recipe' | 'story' | 'bill' | 'promise' | 'general';
  title: string;
  summary: string;
  source_type: string;
  reminder_at: string | null;
  completed: number;
  created_at: string;
}

const TOKEN_KEY = 'niva_auth_token_v1';

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
}

async function req<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers || {});
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(init.body instanceof FormData) && init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...init, headers, credentials: 'include' });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string; code?: string };
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return data;
}

export const api = {
  health: () =>
    req<{ ok: boolean; sarvamConfigured: boolean; languages: LanguageOption[] }>('/api/health'),

  signup: (payload: {
    email: string;
    password: string;
    fullName: string;
    preferredLanguage: string;
  }) => req<{ token: string; user: UserProfile }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),

  login: (payload: { email: string; password: string }) =>
    req<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),

  logout: () => req<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),

  me: () => req<{ user: UserProfile }>('/api/auth/me'),

  listFamily: () => req<{ members: FamilyMember[] }>('/api/family'),

  addFamily: (payload: {
    name: string;
    relationship: string;
    phone?: string;
    preferredLanguage: string;
    callCadenceDays?: number;
  }) => req<{ member: FamilyMember }>('/api/family', { method: 'POST', body: JSON.stringify(payload) }),

  deleteFamily: (id: number) => req<{ ok: boolean }>(`/api/family/${id}`, { method: 'DELETE' }),

  listVoiceMessages: (memberId: number) =>
    req<{ member: FamilyMember; messages: VoiceMessage[] }>(`/api/voice-bridge/${memberId}`),

  sendVoiceBridge: (memberId: number, form: FormData) =>
    req<{ message: VoiceMessage }>(`/api/voice-bridge/${memberId}`, { method: 'POST', body: form }),

  listBillAudits: () => req<{ audits: BillAudit[] }>('/api/bill-shield'),

  runBillShield: (form: FormData) =>
    req<{ audit: BillAudit; modelsUsed: string[] }>('/api/bill-shield', { method: 'POST', body: form }),

  listMemories: () => req<{ memories: FamilyMemory[] }>('/api/memories'),

  createMemory: (payload: {
    familyMemberId?: number | null;
    category?: FamilyMemory['category'];
    title?: string;
    summary: string;
    autoSummarize?: boolean;
    reminderAt?: string | null;
  }) => req<{ memory: FamilyMemory }>('/api/memories', { method: 'POST', body: JSON.stringify(payload) }),

  updateMemory: (id: number, payload: { completed?: boolean; title?: string }) =>
    req<{ memory: FamilyMemory }>(`/api/memories/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  deleteMemory: (id: number) => req<{ ok: boolean }>(`/api/memories/${id}`, { method: 'DELETE' }),
};
