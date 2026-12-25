import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookHeart,
  Check,
  CheckCircle2,
  FileUp,
  LogOut,
  Mic,
  MicOff,
  Moon,
  Plus,
  Send,
  ShieldAlert,
  Sparkles,
  Sun,
  Trash2,
  Users,
  Volume2,
} from 'lucide-react';
import {
  api,
  getToken,
  setToken,
  type BillAudit,
  type FamilyMember,
  type FamilyMemory,
  type LanguageOption,
  type UserProfile,
  type VoiceMessage,
} from './lib/api';
import { NivaLogo } from './components/NivaLogo';
import { LandingPage } from './components/LandingPage';

type ViewMode = 'landing' | 'app';
type TabId = 'family' | 'voice' | 'shield' | 'memories';

export default function App() {
  const [view, setView] = useState<ViewMode>(() =>
    window.location.pathname.startsWith('/app') ? 'app' : 'landing'
  );
  const [tab, setTab] = useState<TabId>('family');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('niva_theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('niva_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  useEffect(() => {
    const target = view === 'landing' ? '/' : `/app/${tab === 'family' ? '' : tab}`.replace(/\/$/, '');
    if (window.location.pathname !== target) {
      window.history.pushState(null, '', target);
    }
  }, [view, tab]);

  const [sarvamConfigured, setSarvamConfigured] = useState(false);
  const [languages, setLanguages] = useState<LanguageOption[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('signup');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authFullName, setAuthFullName] = useState('');
  const [authLang, setAuthLang] = useState('en-IN');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authBusy, setAuthBusy] = useState(false);

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [selectedMemberId, setSelectedMemberId] = useState<number | null>(null);
  const [voiceMessages, setVoiceMessages] = useState<VoiceMessage[]>([]);
  const [audits, setAudits] = useState<BillAudit[]>([]);
  const [memories, setMemories] = useState<FamilyMemory[]>([]);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Add Family Member form
  const [memberName, setMemberName] = useState('');
  const [memberRel, setMemberRel] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberLang, setMemberLang] = useState('hi-IN');
  const [memberCadence, setMemberCadence] = useState('3');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Voice Bridge state
  const [voiceText, setVoiceText] = useState('');
  const [voiceDirection, setVoiceDirection] = useState<'outbound' | 'inbound'>('outbound');
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Bill & Scam Shield state
  const [billTitle, setBillTitle] = useState('');
  const [billText, setBillText] = useState('');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [billLang, setBillLang] = useState('hi-IN');
  const [billMemberId, setBillMemberId] = useState<string>('');

  // Memory Vault state
  const [memTitle, setMemTitle] = useState('');
  const [memSummary, setMemSummary] = useState('');
  const [memCategory, setMemCategory] = useState<FamilyMemory['category']>('story');
  const [memAutoSummarize, setMemAutoSummarize] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadWorkspace = useCallback(async () => {
    const [famRes, auditRes, memRes] = await Promise.all([
      api.listFamily(),
      api.listBillAudits(),
      api.listMemories(),
    ]);
    setMembers(famRes.members);
    setAudits(auditRes.audits);
    setMemories(memRes.memories);
    setSelectedMemberId((prev) => {
      if (prev && famRes.members.some((m) => m.id === prev)) return prev;
      return famRes.members[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await api.health();
        if (!active) return;
        setSarvamConfigured(health.sarvamConfigured);
        setLanguages(health.languages);
      } catch {
        // ignore health error on boot
      }

      if (!getToken()) {
        if (active) setAuthLoading(false);
        return;
      }

      try {
        const me = await api.me();
        if (!active) return;
        setUser(me.user);
        await loadWorkspace();
      } catch {
        setToken(null);
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspace]);

  useEffect(() => {
    if (!user || !selectedMemberId) {
      setVoiceMessages([]);
      return;
    }
    api
      .listVoiceMessages(selectedMemberId)
      .then((res) => setVoiceMessages(res.messages))
      .catch(() => {});
  }, [user, selectedMemberId]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthBusy(true);
    try {
      const res =
        authMode === 'signup'
          ? await api.signup({
              email: authEmail,
              password: authPassword,
              fullName: authFullName,
              preferredLanguage: authLang,
            })
          : await api.login({ email: authEmail, password: authPassword });

      setToken(res.token);
      setUser(res.user);
      setAuthPassword('');
      await loadWorkspace();
      showToast(`Welcome to Niva, ${res.user.fullName}!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setToken(null);
    setUser(null);
    setMembers([]);
    setVoiceMessages([]);
    setAudits([]);
    setMemories([]);
    showToast('Signed out cleanly.');
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setBusyKey('add_member');
    try {
      const res = await api.addFamily({
        name: memberName,
        relationship: memberRel,
        phone: memberPhone,
        preferredLanguage: memberLang,
        callCadenceDays: Number(memberCadence || 3),
      });
      setMembers((prev) => [res.member, ...prev]);
      setSelectedMemberId(res.member.id);
      setMemberName('');
      setMemberRel('');
      setMemberPhone('');
      showToast(`Added ${res.member.name} to your Family Circle.`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to add family member.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteMember = async (id: number) => {
    setStatusError(null);
    try {
      await api.deleteFamily(id);
      setMembers((prev) => prev.filter((m) => m.id !== id));
      if (selectedMemberId === id) setSelectedMemberId(null);
      showToast('Removed family member.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not delete member.');
    }
  };

  const sendVoicePayload = async (form: FormData) => {
    if (!selectedMemberId) return;
    setStatusError(null);
    setBusyKey('voice');
    try {
      const res = await api.sendVoiceBridge(selectedMemberId, form);
      setVoiceMessages((prev) => [res.message, ...prev]);
      setVoiceText('');
      showToast('Translated & synthesized with Sarvam AI!');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Voice Bridge call failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSendVoiceText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMemberId || !voiceText.trim()) return;
    const form = new FormData();
    form.append('text', voiceText.trim());
    form.append('direction', voiceDirection);
    await sendVoicePayload(form);
  };

  const handleToggleRecording = async () => {
    if (!selectedMemberId) return;
    setStatusError(null);
    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      recordedChunksRef.current = [];
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(recordedChunksRef.current, { type: 'audio/webm' });
        if (blob.size === 0) return;
        const form = new FormData();
        form.append('audio', blob, 'niva-voice.webm');
        form.append('direction', voiceDirection);
        await sendVoicePayload(form);
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      setStatusError('Microphone access was denied. Allow mic permission or type your message below.');
    }
  };

  const handleRunBillShield = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    if (!billText.trim() && !billFile) {
      setStatusError('Upload a bill/prescription image or paste the suspicious SMS text.');
      return;
    }
    setBusyKey('shield');
    try {
      const form = new FormData();
      if (billTitle.trim()) form.append('title', billTitle.trim());
      if (billText.trim()) form.append('text', billText.trim());
      if (billFile) form.append('file', billFile);
      form.append('nativeLanguage', billLang);
      if (billMemberId) form.append('familyMemberId', billMemberId);

      const res = await api.runBillShield(form);
      setAudits((prev) => [res.audit, ...prev]);
      setBillTitle('');
      setBillText('');
      setBillFile(null);
      const memRes = await api.listMemories();
      setMemories(memRes.memories);
      showToast(`Audit complete: ${res.audit.verdict} (${res.audit.prism_latency_ms}ms)`);
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Bill & Scam Shield failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusError(null);
    setBusyKey('memory');
    try {
      const res = await api.createMemory({
        familyMemberId: selectedMemberId,
        category: memCategory,
        title: memTitle.trim() || undefined,
        summary: memSummary.trim(),
        autoSummarize: memAutoSummarize,
      });
      setMemories((prev) => [res.memory, ...prev]);
      setMemTitle('');
      setMemSummary('');
      showToast(memAutoSummarize ? 'Summarized with Sarvam 105B & saved!' : 'Saved to Family Memory Vault.');
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleMemoryDone = async (mem: FamilyMemory) => {
    const res = await api.updateMemory(mem.id, { completed: !mem.completed });
    setMemories((prev) => prev.map((m) => (m.id === mem.id ? res.memory : m)));
  };

  const handleDeleteMemory = async (id: number) => {
    await api.deleteMemory(id);
    setMemories((prev) => prev.filter((m) => m.id !== id));
  };

  const playBase64Audio = (b64: string) => {
    if (!b64) return;
    const audio = new Audio(`data:audio/wav;base64,${b64}`);
    void audio.play();
  };

  if (view === 'landing') {
    return (
      <LandingPage
        onLaunchApp={() => setView('app')}
        sarvamConfigured={sarvamConfigured}
        darkMode={darkMode}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
      />
    );
  }

  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-[#09080D] text-white' : 'bg-[#FAF7F2] text-[#111018]'
      }`}
    >
      {/* Top App Bar */}
      <header
        className={`sticky top-0 z-40 border-b backdrop-blur-md ${
          darkMode ? 'border-white/10 bg-[#09080D]/90' : 'border-[#EAE2D6] bg-white/90'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" onClick={() => setView('landing')}>
              <NivaLogo size="sm" light={darkMode} />
            </button>
            <span
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                sarvamConfigured
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                  : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  sarvamConfigured ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {sarvamConfigured ? 'Sarvam AI Connected' : 'SARVAM_API_KEY Needed'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label="Toggle theme"
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border ${
                darkMode ? 'border-white/15 bg-white/5' : 'border-[#E7DDD0] bg-white'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>
            {user && (
              <button
                type="button"
                onClick={handleLogout}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold ${
                  darkMode
                    ? 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                    : 'border-[#E7DDD0] bg-white text-[#57534E] hover:text-[#111018]'
                }`}
              >
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6">
        {!sarvamConfigured && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs leading-relaxed">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
            <div>
              <strong>Live Sarvam AI key required:</strong> Set <code className="font-mono">SARVAM_API_KEY</code> in{' '}
              <code className="font-mono">.env.local</code> (get one at{' '}
              <a
                href="https://indus.sarvam.ai/key-management"
                target="_blank"
                rel="noreferrer"
                className="underline font-bold"
              >
                indus.sarvam.ai
              </a>
              ). Niva uses zero mocks — voice translation, 44ms Prism scam audits, and Sarvam 105B
              summaries execute strictly against real Sarvam AI APIs.
            </div>
          </div>
        )}

        {authLoading ? (
          <div className="py-24 text-center text-sm opacity-60">Loading your Family Hub…</div>
        ) : !user ? (
          /* Auth Gate */
          <div className="mx-auto max-w-md pt-6">
            <div className="niva-card rounded-3xl p-7 sm:p-8 space-y-5">
              <div>
                <h1 className="font-syne text-2xl font-bold">
                  {authMode === 'signup' ? 'Create your Niva account' : 'Sign in to Niva'}
                </h1>
                <p className="mt-1 text-xs opacity-65">
                  Your family circle, voice translations, and bill audits are strictly private to
                  your account.
                </p>
              </div>

              <div className="grid grid-cols-2 rounded-xl border border-black/10 dark:border-white/10 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`rounded-lg py-2 transition ${
                    authMode === 'signup' ? 'niva-gradient text-white' : 'opacity-65'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`rounded-lg py-2 transition ${
                    authMode === 'login' ? 'niva-gradient text-white' : 'opacity-65'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {authError}
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold opacity-80">Full Name</label>
                    <input
                      type="text"
                      required
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#EA580C] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold opacity-80">Email</label>
                  <input
                    type="email"
                    required
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#EA580C] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold opacity-80">Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#EA580C] focus:outline-none"
                  />
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold opacity-80">Your Primary Language</label>
                    <select
                      value={authLang}
                      onChange={(e) => setAuthLang(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3.5 py-2.5 text-sm focus:border-[#EA580C] focus:outline-none"
                    >
                      {languages.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label} ({l.nativeLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authBusy}
                  className="w-full rounded-2xl niva-gradient py-3.5 text-sm font-bold text-white shadow-lg hover:opacity-95 disabled:opacity-60 transition"
                >
                  {authBusy
                    ? 'Please wait…'
                    : authMode === 'signup'
                    ? 'Create Account & Enter Hub'
                    : 'Sign In'}
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Authenticated Family Hub */
          <div className="space-y-6">
            {/* Desktop Tab Bar */}
            <div className="hidden sm:flex items-center gap-2 rounded-2xl border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.03] p-1.5">
              {(
                [
                  { id: 'family', label: 'Family Circle', icon: Users },
                  { id: 'voice', label: 'Voice Bridge', icon: Mic },
                  { id: 'shield', label: 'Bill & Scam Shield', icon: ShieldAlert },
                  { id: 'memories', label: 'Memory Vault', icon: BookHeart },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTab(t.id);
                      setStatusError(null);
                    }}
                    className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition ${
                      active ? 'niva-gradient text-white shadow' : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>

            {statusError && (
              <div className="rounded-2xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-300">
                {statusError}
              </div>
            )}

            {/* ==================== TAB 1: FAMILY CIRCLE ==================== */}
            {tab === 'family' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleAddMember}
                  className="niva-card rounded-3xl p-6 space-y-4 lg:col-span-5"
                >
                  <div>
                    <h2 className="font-syne text-xl font-bold">Add Family Member</h2>
                    <p className="mt-1 text-xs opacity-65">
                      Set their mother tongue so Niva translates your voice and bill warnings
                      automatically.
                    </p>
                  </div>
                  <div>
                    <label className="block text-xs font-bold opacity-80">Name</label>
                    <input
                      type="text"
                      required
                      value={memberName}
                      onChange={(e) => setMemberName(e.target.value)}
                      placeholder="e.g. Amma or Dadi"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold opacity-80">Relationship</label>
                      <input
                        type="text"
                        required
                        value={memberRel}
                        onChange={(e) => setMemberRel(e.target.value)}
                        placeholder="Mother, Father…"
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold opacity-80">Call Every (Days)</label>
                      <input
                        type="number"
                        min={1}
                        max={30}
                        value={memberCadence}
                        onChange={(e) => setMemberCadence(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold opacity-80">Mother Tongue</label>
                    <select
                      value={memberLang}
                      onChange={(e) => setMemberLang(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3.5 py-2.5 text-sm"
                    >
                      {languages.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.label} ({l.nativeLabel})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold opacity-80">Phone (optional)</label>
                    <input
                      type="tel"
                      value={memberPhone}
                      onChange={(e) => setMemberPhone(e.target.value)}
                      placeholder="+91 98..."
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={busyKey === 'add_member'}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-2xl niva-gradient py-3 text-sm font-bold text-white"
                  >
                    <Plus className="h-4 w-4" />
                    {busyKey === 'add_member' ? 'Adding…' : 'Add to Family Circle'}
                  </button>
                </form>

                <div className="space-y-4 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-syne text-xl font-bold">
                      Your Family Circle ({members.length})
                    </h2>
                  </div>

                  {members.length === 0 ? (
                    <div className="niva-card rounded-3xl p-10 text-center text-sm opacity-65">
                      No family members added yet. Add Mom, Dad, or a grandparent on the left to
                      start translating calls and protecting them from scams.
                    </div>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {members.map((m) => (
                        <div key={m.id} className="niva-card rounded-2xl p-5 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-syne text-lg font-bold">{m.name}</div>
                              <div className="text-xs opacity-65">
                                {m.relationship} · {m.preferred_language}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteMember(m.id)}
                              className="opacity-45 hover:text-rose-500 hover:opacity-100"
                              title="Remove"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          <div className="text-[11px] opacity-60">
                            {m.last_called_at
                              ? `Last bridged: ${new Date(m.last_called_at).toLocaleDateString()}`
                              : `Goal: call every ${m.call_cadence_days} day(s)`}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMemberId(m.id);
                              setTab('voice');
                            }}
                            className="w-full rounded-xl niva-teal-gradient py-2 text-xs font-bold text-white"
                          >
                            Open Voice Bridge →
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 2: VOICE BRIDGE ==================== */}
            {tab === 'voice' && (
              <div className="space-y-5">
                {members.length === 0 ? (
                  <div className="niva-card rounded-3xl p-10 text-center space-y-3">
                    <p className="text-sm opacity-75">Add a family member first to use the Cross-Language Voice Bridge.</p>
                    <button
                      type="button"
                      onClick={() => setTab('family')}
                      className="rounded-xl niva-gradient px-5 py-2.5 text-xs font-bold text-white"
                    >
                      Add Family Member
                    </button>
                  </div>
                ) : (
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="niva-card rounded-3xl p-6 space-y-4 lg:col-span-5">
                      <div>
                        <h2 className="font-syne text-xl font-bold">Cross-Language Voice Bridge</h2>
                        <p className="mt-1 text-xs opacity-65">
                          Powered by Sarvam Saaras (ASR) + Mayura (Translate) + Bulbul (Native Voice).
                        </p>
                      </div>

                      <div>
                        <label className="block text-xs font-bold opacity-80">Talking With</label>
                        <select
                          value={selectedMemberId ?? ''}
                          onChange={(e) => setSelectedMemberId(Number(e.target.value))}
                          className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3.5 py-2.5 text-sm"
                        >
                          {members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.relationship} · {m.preferred_language})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setVoiceDirection('outbound')}
                          className={`rounded-xl py-2.5 border ${
                            voiceDirection === 'outbound'
                              ? 'niva-teal-gradient text-white border-transparent'
                              : 'border-black/15 dark:border-white/15 opacity-70'
                          }`}
                        >
                          You → {selectedMember?.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => setVoiceDirection('inbound')}
                          className={`rounded-xl py-2.5 border ${
                            voiceDirection === 'inbound'
                              ? 'niva-teal-gradient text-white border-transparent'
                              : 'border-black/15 dark:border-white/15 opacity-70'
                          }`}
                        >
                          {selectedMember?.name} → You
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleToggleRecording}
                        disabled={busyKey === 'voice'}
                        className={`flex w-full items-center justify-center gap-2.5 rounded-2xl py-4 text-sm font-bold text-white shadow-lg transition ${
                          recording ? 'bg-rose-600 animate-pulse' : 'niva-gradient'
                        }`}
                      >
                        {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                        {recording
                          ? 'Stop & Translate Voice'
                          : busyKey === 'voice'
                          ? 'Running Saaras → Mayura → Bulbul…'
                          : 'Hold / Tap to Speak Live'}
                      </button>

                      <form onSubmit={handleSendVoiceText} className="space-y-3 pt-2 border-t border-black/10 dark:border-white/10">
                        <label className="block text-xs font-bold opacity-80">
                          Or type a message to translate &amp; speak aloud
                        </label>
                        <textarea
                          rows={3}
                          value={voiceText}
                          onChange={(e) => setVoiceText(e.target.value)}
                          placeholder="e.g. Did you take your morning medicine today?"
                          className="w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                        />
                        <button
                          type="submit"
                          disabled={busyKey === 'voice' || !voiceText.trim()}
                          className="inline-flex w-full items-center justify-center gap-2 rounded-xl niva-teal-gradient py-3 text-xs font-bold text-white disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" /> Translate &amp; Generate Bulbul Audio
                        </button>
                      </form>
                    </div>

                    <div className="space-y-3 lg:col-span-7">
                      <h3 className="font-syne text-lg font-bold">
                        Bridged Conversation ({voiceMessages.length})
                      </h3>
                      {voiceMessages.length === 0 ? (
                        <div className="niva-card rounded-3xl p-10 text-center text-sm opacity-65">
                          No bridged voice notes with {selectedMember?.name} yet. Record your voice or
                          send a message to hear Bulbul speak naturally in {selectedMember?.preferred_language}.
                        </div>
                      ) : (
                        voiceMessages.map((msg) => (
                          <div key={msg.id} className="niva-card rounded-2xl p-4 space-y-2.5">
                            <div className="flex items-center justify-between text-[11px] opacity-60">
                              <span className="font-bold uppercase">
                                {msg.source_language} → {msg.target_language} · {msg.latency_ms}ms
                              </span>
                              <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                            </div>
                            <p className="text-xs opacity-75">{msg.original_text}</p>
                            <p className="text-base font-bold">{msg.translated_text}</p>
                            {msg.audio_base64 && (
                              <button
                                type="button"
                                onClick={() => playBase64Audio(msg.audio_base64)}
                                className="inline-flex items-center gap-1.5 rounded-full bg-[#0D9488]/15 px-3.5 py-1.5 text-xs font-bold text-[#0F766E] dark:text-[#5EEAD4]"
                              >
                                <Volume2 className="h-3.5 w-3.5" /> Play Bulbul Voice Audio
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ==================== TAB 3: BILL & SCAM SHIELD ==================== */}
            {tab === 'shield' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleRunBillShield}
                  className="niva-card rounded-3xl p-6 space-y-4 lg:col-span-5"
                >
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[11px] font-bold text-[#EA580C]">
                      <ShieldAlert className="h-3.5 w-3.5" /> Document AI + Sarvam Prism 44ms + Bulbul
                    </span>
                    <h2 className="font-syne mt-2 text-xl font-bold">Bill &amp; Scam Shield</h2>
                    <p className="mt-1 text-xs opacity-65">
                      Snap a hospital bill, utility bill, or paste a suspicious KYC SMS. Niva scores
                      scam risk and explains it aloud in your parent&apos;s native language.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">Title (optional)</label>
                    <input
                      type="text"
                      value={billTitle}
                      onChange={(e) => setBillTitle(e.target.value)}
                      placeholder="e.g. Clinic Invoice or Bank KYC SMS"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold opacity-80">Explain In Language</label>
                      <select
                        value={billLang}
                        onChange={(e) => setBillLang(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs"
                      >
                        {languages.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold opacity-80">For Family Member</label>
                      <select
                        value={billMemberId}
                        onChange={(e) => setBillMemberId(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3 py-2.5 text-xs"
                      >
                        <option value="">General</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">
                      Upload Bill / Prescription Photo (optional)
                    </label>
                    <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#EA580C]/50 py-3.5 text-xs font-bold text-[#EA580C] hover:bg-orange-500/5">
                      <FileUp className="h-4 w-4" />
                      {billFile ? billFile.name : 'Choose image or PDF'}
                      <input
                        type="file"
                        accept="image/*,application/pdf"
                        onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">
                      Paste SMS / WhatsApp Message or Bill Details
                    </label>
                    <textarea
                      rows={4}
                      value={billText}
                      onChange={(e) => setBillText(e.target.value)}
                      placeholder="Paste suspicious bank SMS, link, or bill line items here…"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busyKey === 'shield'}
                    className="w-full rounded-2xl niva-gradient py-3.5 text-sm font-bold text-white shadow-lg disabled:opacity-50"
                  >
                    {busyKey === 'shield'
                      ? 'Auditing with Prism + Sarvam 105B + Bulbul…'
                      : 'Run 44ms Scam & Overcharge Audit'}
                  </button>
                </form>

                <div className="space-y-4 lg:col-span-7">
                  <h3 className="font-syne text-xl font-bold">Audit History ({audits.length})</h3>
                  {audits.length === 0 ? (
                    <div className="niva-card rounded-3xl p-10 text-center text-sm opacity-65">
                      No bills or messages audited yet. Upload a bill photo or paste an SMS on the
                      left to see calibrated Sarvam Prism probabilities and hear a native-language
                      explanation.
                    </div>
                  ) : (
                    audits.map((a) => {
                      const scamPct = Math.round(a.scam_probability * 100);
                      const overPct = Math.round(a.overcharge_probability * 100);
                      const badgeCls =
                        a.verdict === 'HIGH_RISK'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                          : a.verdict === 'CAUTION'
                          ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
                      return (
                        <div key={a.id} className="niva-card rounded-2xl p-5 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="font-syne text-base font-bold">{a.title}</div>
                            <span className={`rounded-full px-3 py-0.5 text-[11px] font-extrabold ${badgeCls}`}>
                              {a.verdict} · {a.prism_latency_ms}ms
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-3 text-xs">
                            <div>
                              <div className="flex justify-between font-bold">
                                <span>Scam Risk</span>
                                <span>{scamPct}%</span>
                              </div>
                              <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                                <div
                                  className="h-full rounded-full bg-rose-500"
                                  style={{ width: `${scamPct}%` }}
                                />
                              </div>
                            </div>
                            <div>
                              <div className="flex justify-between font-bold">
                                <span>Overcharge Risk</span>
                                <span>{overPct}%</span>
                              </div>
                              <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                                <div
                                  className="h-full rounded-full bg-amber-500"
                                  style={{ width: `${overPct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          <p className="text-xs opacity-75">{a.explanation_en}</p>
                          <div className="rounded-xl bg-[#0D9488]/10 p-3 text-sm font-semibold">
                            <div className="text-[10px] font-bold uppercase text-[#0F766E] dark:text-[#5EEAD4]">
                              Mother-Tongue Explanation ({a.native_language})
                            </div>
                            <p className="mt-1">{a.explanation_native}</p>
                          </div>

                          {a.audio_base64 && (
                            <button
                              type="button"
                              onClick={() => playBase64Audio(a.audio_base64)}
                              className="inline-flex items-center gap-1.5 rounded-full niva-teal-gradient px-4 py-1.5 text-xs font-bold text-white"
                            >
                              <Volume2 className="h-3.5 w-3.5" /> Play Audio Warning for Parents
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {/* ==================== TAB 4: FAMILY MEMORY VAULT ==================== */}
            {tab === 'memories' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <form
                  onSubmit={handleCreateMemory}
                  className="niva-card rounded-3xl p-6 space-y-4 lg:col-span-5"
                >
                  <div>
                    <h2 className="font-syne text-xl font-bold">Save a Family Memory</h2>
                    <p className="mt-1 text-xs opacity-65">
                      Log a recipe, doctor update, or call promise — or let Sarvam 105B summarize a
                      raw call note automatically.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">Title (optional if auto-summarizing)</label>
                    <input
                      type="text"
                      value={memTitle}
                      onChange={(e) => setMemTitle(e.target.value)}
                      placeholder="e.g. Mom's Rasam Recipe or Dad's Checkup"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">Category</label>
                    <select
                      value={memCategory}
                      onChange={(e) => setMemCategory(e.target.value as FamilyMemory['category'])}
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#13111C] px-3.5 py-2.5 text-sm"
                    >
                      <option value="story">Family Story</option>
                      <option value="health">Health Update</option>
                      <option value="recipe">Family Recipe</option>
                      <option value="promise">Call-Back Promise</option>
                      <option value="bill">Bill Checked</option>
                      <option value="general">General</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold opacity-80">Note / Call Highlights</label>
                    <textarea
                      rows={4}
                      required
                      value={memSummary}
                      onChange={(e) => setMemSummary(e.target.value)}
                      placeholder="Write what you talked about or promised to follow up on…"
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={memAutoSummarize}
                      onChange={(e) => setMemAutoSummarize(e.target.checked)}
                      className="h-4 w-4 accent-[#EA580C]"
                    />
                    <Sparkles className="h-3.5 w-3.5 text-[#EA580C]" />
                    Auto-summarize &amp; set follow-up date with Sarvam 105B
                  </label>

                  <button
                    type="submit"
                    disabled={busyKey === 'memory'}
                    className="w-full rounded-2xl niva-gradient py-3 text-sm font-bold text-white"
                  >
                    {busyKey === 'memory' ? 'Saving…' : 'Save to Memory Vault'}
                  </button>
                </form>

                <div className="space-y-3 lg:col-span-7">
                  <h3 className="font-syne text-xl font-bold">
                    Living Family Timeline ({memories.length})
                  </h3>
                  {memories.length === 0 ? (
                    <div className="niva-card rounded-3xl p-10 text-center text-sm opacity-65">
                      No family memories saved yet. Record a highlight or run a Bill &amp; Scam
                      audit to populate your shared timeline.
                    </div>
                  ) : (
                    memories.map((m) => (
                      <div
                        key={m.id}
                        className={`niva-card rounded-2xl p-4 flex items-start justify-between gap-3 ${
                          m.completed ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            onClick={() => handleToggleMemoryDone(m)}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                              m.completed
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'border-black/25 dark:border-white/25'
                            }`}
                          >
                            {m.completed ? <Check className="h-3 w-3" /> : null}
                          </button>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-sm">{m.title}</span>
                              <span className="rounded-full bg-orange-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#EA580C]">
                                {m.category}
                              </span>
                            </div>
                            <p className="mt-1 text-xs opacity-75 leading-relaxed">{m.summary}</p>
                            {m.reminder_at && (
                              <div className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0F766E] dark:text-[#5EEAD4]">
                                <CheckCircle2 className="h-3 w-3" /> Follow-up:{' '}
                                {new Date(m.reminder_at).toLocaleDateString()}
                              </div>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemory(m.id)}
                          className="opacity-45 hover:text-rose-500 hover:opacity-100"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Mobile Bottom Nav */}
      {user && (
        <nav
          className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t backdrop-blur-md sm:hidden ${
            darkMode ? 'border-white/10 bg-[#09080D]/95' : 'border-[#EAE2D6] bg-white/95'
          }`}
        >
          {(
            [
              { id: 'family', label: 'Family', icon: Users },
              { id: 'voice', label: 'Voice', icon: Mic },
              { id: 'shield', label: 'Shield', icon: ShieldAlert },
              { id: 'memories', label: 'Vault', icon: BookHeart },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 py-2.5 text-[10px] font-bold ${
                  active ? 'text-[#EA580C]' : 'opacity-55'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {toast && (
        <div className="fixed bottom-20 right-4 sm:bottom-6 sm:right-6 z-50 rounded-2xl bg-[#111018] px-4 py-3 text-xs font-bold text-white shadow-2xl border border-white/10">
          {toast}
        </div>
      )}
    </div>
  );
}
