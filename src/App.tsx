import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookHeart,
  Camera,
  Check,
  CheckCircle2,
  Download,
  FileUp,
  HelpCircle,
  LogOut,
  Mic,
  MicOff,
  Moon,
  PhoneCall,
  Plus,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Users,
  Volume2,
  X,
} from 'lucide-react';
import {
  api,
  type BillAudit,
  type FamilyMember,
  type FamilyMemory,
  type LanguageOption,
  type UserProfile,
  type VoiceMessage,
} from './lib/api';
import { NivaLogo } from './components/NivaLogo';
import { LandingPage } from './components/LandingPage';
import { FirstTimeIntro, GuidedTourModal } from './components/OnboardingFlow';

type ViewMode = 'landing' | 'app';
type TabId = 'family' | 'voice' | 'shield' | 'memories';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

function isStandaloneMobileApp(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean(nav.standalone)
  );
}

function haptic(ms = 12): void {
  try {
    if ('vibrate' in navigator) navigator.vibrate(ms);
  } catch {
    // ignore
  }
}

function parseLocationRoute(): { view: ViewMode; tab: TabId } {
  const p = window.location.pathname;
  const standalone = isStandaloneMobileApp();
  if (!p.startsWith('/app') && !standalone) return { view: 'landing', tab: 'family' };
  if (p.startsWith('/app/voice')) return { view: 'app', tab: 'voice' };
  if (p.startsWith('/app/shield')) return { view: 'app', tab: 'shield' };
  if (p.startsWith('/app/memories')) return { view: 'app', tab: 'memories' };
  return { view: 'app', tab: 'family' };
}

export default function App() {
  const initialRoute = parseLocationRoute();
  const [view, setView] = useState<ViewMode>(initialRoute.view);
  const [tab, setTab] = useState<TabId>(initialRoute.tab);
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

  useEffect(() => {
    const onPopState = () => {
      const next = parseLocationRoute();
      setView(next.view);
      setTab(next.tab);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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

  // Single-active audio playback controller (prevents overlapping voices & supports Stop)
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const [playingAudioKey, setPlayingAudioKey] = useState<string | null>(null);
  const [audioCache, setAudioCache] = useState<Record<string, string>>({});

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
  const [billPreviewUrl, setBillPreviewUrl] = useState<string | null>(null);
  const [billLang, setBillLang] = useState('hi-IN');
  const [billMemberId, setBillMemberId] = useState<string>('');

  // PWA Install Prompt state
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => isStandaloneMobileApp());
  const [showIosInstallHelp, setShowIosInstallHelp] = useState(false);

  // First-time App Intro & Post-Login Guided Tour state
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    try {
      return localStorage.getItem('niva_intro_seen_v1') !== '1';
    } catch {
      return false;
    }
  });
  const [showTour, setShowTour] = useState(false);

  const completeIntro = () => {
    haptic(12);
    setShowIntro(false);
    try {
      localStorage.setItem('niva_intro_seen_v1', '1');
    } catch {
      // ignore
    }
  };

  const maybeStartTourForUser = useCallback((u: UserProfile) => {
    try {
      const doneKey = `niva_tour_done_v1_${u.id}`;
      if (localStorage.getItem(doneKey) !== '1') {
        setTab('family');
        setShowTour(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const finishTour = () => {
    haptic(12);
    setShowTour(false);
    if (user) {
      try {
        localStorage.setItem(`niva_tour_done_v1_${user.id}`, '1');
      } catch {
        // ignore
      }
    }
  };

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
      showToast('Niva installed on your home screen!');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  useEffect(() => {
    if (!billFile) {
      setBillPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(billFile);
    setBillPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [billFile]);

  const handleInstallApp = async () => {
    haptic(15);
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === 'accepted') setInstallPrompt(null);
      return;
    }
    setShowIosInstallHelp(true);
  };

  const handleShareToFamily = async (params: {
    key: string;
    title: string;
    text: string;
    inlineBase64?: string;
    fetcher?: () => Promise<{ audio_base64: string }>;
  }) => {
    haptic(12);
    setStatusError(null);
    try {
      let b64 = params.inlineBase64 || audioCache[params.key];
      if (!b64 && params.fetcher) {
        const res = await params.fetcher();
        b64 = res.audio_base64;
        setAudioCache((prev) => ({ ...prev, [params.key]: b64 }));
      }
      const files: File[] = [];
      if (b64) {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        files.push(new File([bytes], 'niva-voice-message.wav', { type: 'audio/wav' }));
      }
      if (navigator.share) {
        const payload: ShareData = { title: params.title, text: params.text };
        if (files.length && navigator.canShare?.({ files })) {
          payload.files = files;
        }
        await navigator.share(payload);
        showToast('Shared with your family!');
        return;
      }
      window.open(`https://wa.me/?text=${encodeURIComponent(params.text)}`, '_blank', 'noopener,noreferrer');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      window.open(`https://wa.me/?text=${encodeURIComponent(params.text)}`, '_blank', 'noopener,noreferrer');
    }
  };

  // Memory Vault state
  const [memTitle, setMemTitle] = useState('');
  const [memSummary, setMemSummary] = useState('');
  const [memCategory, setMemCategory] = useState<FamilyMemory['category']>('story');
  const [memAutoSummarize, setMemAutoSummarize] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const stopActiveAudio = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.currentTime = 0;
      activeAudioRef.current = null;
    }
    setPlayingAudioKey(null);
  }, []);

  useEffect(() => () => stopActiveAudio(), [stopActiveAudio]);

  const handleToggleAudio = async (
    key: string,
    inlineBase64: string | undefined,
    fetcher: () => Promise<{ audio_base64: string }>
  ) => {
    if (playingAudioKey === key) {
      stopActiveAudio();
      return;
    }
    stopActiveAudio();
    setStatusError(null);
    try {
      let b64 = inlineBase64 || audioCache[key];
      if (!b64) {
        const res = await fetcher();
        b64 = res.audio_base64;
        setAudioCache((prev) => ({ ...prev, [key]: b64 }));
      }
      if (!b64) return;
      const audio = new Audio(`data:audio/wav;base64,${b64}`);
      activeAudioRef.current = audio;
      setPlayingAudioKey(key);
      audio.onended = () => {
        if (activeAudioRef.current === audio) {
          activeAudioRef.current = null;
          setPlayingAudioKey(null);
        }
      };
      audio.onerror = () => {
        if (activeAudioRef.current === audio) {
          activeAudioRef.current = null;
          setPlayingAudioKey(null);
        }
        setStatusError('Audio playback failed on this browser.');
      };
      await audio.play();
    } catch (err) {
      setPlayingAudioKey(null);
      setStatusError(err instanceof Error ? err.message : 'Unable to play audio.');
    }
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

      try {
        const me = await api.me();
        if (!active) return;
        setUser(me.user);
        await loadWorkspace();
        maybeStartTourForUser(me.user);
      } catch {
        // Not signed in
      } finally {
        if (active) setAuthLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadWorkspace, maybeStartTourForUser]);

  useEffect(() => {
    if (!user || !selectedMemberId) {
      setVoiceMessages([]);
      return;
    }
    api
      .listVoiceMessages(selectedMemberId)
      .then((res) => setVoiceMessages(res.messages))
      .catch((err) => {
        setStatusError(err instanceof Error ? err.message : 'Could not load voice messages.');
      });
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

      setUser(res.user);
      setAuthPassword('');
      await loadWorkspace();
      maybeStartTourForUser(res.user);
      showToast(`Welcome to Niva, ${res.user.fullName}!`);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    stopActiveAudio();
    await api.logout().catch(() => {});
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
      setStatusError('Upload a bill/prescription image (JPEG, PNG, WebP) or paste the suspicious SMS text.');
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
    setStatusError(null);
    try {
      const res = await api.updateMemory(mem.id, { completed: !mem.completed });
      setMemories((prev) => prev.map((m) => (m.id === mem.id ? res.memory : m)));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not update memory.');
    }
  };

  const handleDeleteMemory = async (id: number) => {
    setStatusError(null);
    try {
      await api.deleteMemory(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : 'Could not delete memory.');
    }
  };

  if (view === 'landing') {
    return (
      <>
        <LandingPage
          onLaunchApp={() => {
            haptic();
            setView('app');
          }}
          onInstallApp={handleInstallApp}
          isInstalled={isInstalled}
          sarvamConfigured={sarvamConfigured}
          darkMode={darkMode}
          onToggleDarkMode={() => setDarkMode((v) => !v)}
        />
        {showIosInstallHelp && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
            <div className="quo-card w-full max-w-sm rounded-[28px] p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="font-syne text-lg font-extrabold">Install Niva Mobile App</div>
                <button
                  type="button"
                  onClick={() => setShowIosInstallHelp(false)}
                  className="rounded-full p-1.5 opacity-60 hover:opacity-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed opacity-75">
                Add Niva to your phone Home Screen for full-screen voice translation, camera bill
                scanning, and one-tap WhatsApp sharing:
              </p>
              <ol className="space-y-2 text-xs font-semibold">
                <li>1. On <strong>iPhone (Safari)</strong>: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.</li>
                <li>2. On <strong>Android (Chrome)</strong>: tap <strong>⋮ menu</strong> → <strong>Install app</strong>.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIosInstallHelp(false)}
                className="quo-btn-lime w-full rounded-full py-3 text-xs"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  const selectedMember = members.find((m) => m.id === selectedMemberId) || null;
  const navItems = [
    { id: 'family' as const, label: 'Family Circle', icon: Users, count: members.length },
    { id: 'voice' as const, label: 'Voice Bridge', icon: Mic, count: voiceMessages.length },
    { id: 'shield' as const, label: 'Bill & Scam Shield', icon: ShieldAlert, count: audits.length },
    { id: 'memories' as const, label: 'Memory Vault', icon: BookHeart, count: memories.length },
  ];

  return (
    <div
      className={`min-h-screen transition-colors ${
        darkMode ? 'bg-[#0A0A0A] text-white' : 'bg-[#F7F7F5] text-[#0A0A0A]'
      }`}
    >
      {authLoading ? (
        <div className="flex min-h-screen items-center justify-center text-sm font-semibold opacity-60">
          Loading your Niva Workspace…
        </div>
      ) : !user && showIntro ? (
        <FirstTimeIntro onComplete={completeIntro} darkMode={darkMode} />
      ) : !user ? (
        /* Quo-Style Clean Auth Gate */
        <div className="flex min-h-screen flex-col">
          <header className="flex h-16 items-center justify-between border-b border-black/8 dark:border-white/10 bg-white dark:bg-[#0A0A0A] px-6">
            <button type="button" onClick={() => setView('landing')}>
              <NivaLogo size="sm" light={darkMode} />
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label="Toggle theme"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 dark:border-white/15"
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#EDFC47]" /> : <Moon className="h-4 w-4" />}
            </button>
          </header>

          <div className="flex flex-1 items-center justify-center px-4 py-10">
            <div className="quo-card w-full max-w-md rounded-[28px] p-7 sm:p-8 space-y-5">
              <div>
                <h1 className="font-syne text-2xl font-extrabold">
                  {authMode === 'signup' ? 'Create your Niva workspace' : 'Sign in to Niva'}
                </h1>
                <p className="mt-1 text-xs opacity-65">
                  Private family circle, live Indian-language voice bridge, and 44ms scam protection.
                </p>
              </div>

              <div className="grid grid-cols-2 rounded-full border border-black/10 dark:border-white/10 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setAuthError(null);
                  }}
                  className={`rounded-full py-2 transition ${
                    authMode === 'signup' ? 'bg-[#0A0A0A] text-[#EDFC47] dark:bg-[#EDFC47] dark:text-[#0A0A0A]' : 'opacity-65'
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
                  className={`rounded-full py-2 transition ${
                    authMode === 'login' ? 'bg-[#0A0A0A] text-[#EDFC47] dark:bg-[#EDFC47] dark:text-[#0A0A0A]' : 'opacity-65'
                  }`}
                >
                  Sign In
                </button>
              </div>

              {authError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-600 dark:text-rose-300">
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
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#0A0A0A] dark:focus:border-[#EDFC47] focus:outline-none"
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
                    className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#0A0A0A] dark:focus:border-[#EDFC47] focus:outline-none"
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
                    className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-transparent px-3.5 py-2.5 text-sm focus:border-[#0A0A0A] dark:focus:border-[#EDFC47] focus:outline-none"
                  />
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label className="block text-xs font-bold opacity-80">Your Primary Language</label>
                    <select
                      value={authLang}
                      onChange={(e) => setAuthLang(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-sm focus:outline-none"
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
                  className="quo-btn-lime w-full rounded-full py-3.5 text-sm shadow-md disabled:opacity-60"
                >
                  {authBusy
                    ? 'Please wait…'
                    : authMode === 'signup'
                    ? 'Create Workspace →'
                    : 'Sign In →'}
                </button>
              </form>
            </div>
          </div>
        </div>
      ) : (
        /* Quo-Style Authenticated Workspace (Left Jet-Black Rail + Crisp Main Canvas) */
        <div className="flex min-h-screen">
          {/* Desktop Left Rail (Sticky full-height Quo sidebar) */}
          <aside className="hidden lg:flex sticky top-0 h-screen w-[272px] shrink-0 flex-col justify-between border-r border-white/10 bg-[#0A0A0A] p-5 text-white">
            <div className="space-y-6 overflow-y-auto pr-1">
              <div className="flex items-center justify-between px-1">
                <button type="button" onClick={() => setView('landing')}>
                  <NivaLogo size="sm" light />
                </button>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                    sarvamConfigured ? 'bg-[#EDFC47]/15 text-[#EDFC47]' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${sarvamConfigured ? 'bg-[#EDFC47]' : 'bg-amber-400'}`} />
                  {sarvamConfigured ? 'LIVE' : 'KEY'}
                </span>
              </div>

              <nav className="space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setStatusError(null);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold transition ${
                        active
                          ? 'bg-[#EDFC47] text-[#0A0A0A] shadow-sm'
                          : 'text-white/70 hover:bg-white/[0.07] hover:text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="h-4 w-4" />
                        {item.label}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                          active ? 'bg-black/15 text-[#0A0A0A]' : 'bg-white/10 text-white/60'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </nav>

              {members.length > 0 && (
                <div className="border-t border-white/10 pt-5">
                  <div className="px-2 text-[10px] font-bold uppercase tracking-wider text-white/40">
                    Quick Switch Contact
                  </div>
                  <div className="mt-2.5 space-y-1">
                    {members.slice(0, 6).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMemberId(m.id);
                          setTab('voice');
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition ${
                          selectedMemberId === m.id && tab === 'voice'
                            ? 'bg-white/12 text-white font-bold'
                            : 'text-white/65 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#EDFC47]/15 text-[10px] font-extrabold text-[#EDFC47]">
                            {m.name.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="truncate">{m.name}</span>
                        </span>
                        <span className="shrink-0 font-mono text-[10px] text-[#EDFC47]">{m.preferred_language}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2.5 border-t border-white/10 pt-4">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={handleInstallApp}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#EDFC47]/35 bg-[#EDFC47]/10 py-2 text-xs font-bold text-[#EDFC47] hover:bg-[#EDFC47]/20 transition"
                >
                  <Download className="h-3.5 w-3.5" /> Install Mobile App
                </button>
              )}
              <div className="flex items-center justify-between rounded-xl bg-white/[0.05] px-3 py-2.5">
                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-white">{user.fullName}</div>
                  <div className="truncate text-[11px] text-white/45">{user.email}</div>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </aside>

          {/* Main Right Content Area */}
          <div className="flex flex-1 flex-col min-w-0">
            <header
              className={`safe-top sticky top-0 z-30 flex h-14 sm:h-16 items-center justify-between gap-2 border-b px-4 sm:px-8 backdrop-blur-md ${
                darkMode ? 'border-white/10 bg-[#0A0A0A]/95' : 'border-black/10 bg-white/95'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <button type="button" onClick={() => setView('landing')} className="lg:hidden shrink-0">
                  <NivaLogo size="sm" light={darkMode} />
                </button>
                <span className="hidden lg:inline-block font-syne text-base font-extrabold truncate">
                  {navItems.find((n) => n.id === tab)?.label}
                </span>
                <span
                  className={`hidden sm:inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                    sarvamConfigured
                      ? 'bg-[#EDFC47] text-[#0A0A0A]'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {sarvamConfigured ? 'Sarvam Live' : 'SARVAM_API_KEY Needed'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    haptic(10);
                    setTab('family');
                    setShowTour(true);
                  }}
                  aria-label="Replay guided tour"
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 sm:px-3 py-1.5 text-xs font-bold transition ${
                    darkMode
                      ? 'border-white/15 bg-white/5 text-white/85 hover:bg-white/10'
                      : 'border-black/12 bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#ECECE8]'
                  }`}
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Guide</span>
                </button>
                {!isInstalled && (
                  <button
                    type="button"
                    onClick={handleInstallApp}
                    className="inline-flex items-center gap-1 rounded-full bg-[#EDFC47] px-3 py-1.5 text-xs font-extrabold text-[#0A0A0A] shadow-sm"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Install</span>
                  </button>
                )}
                {playingAudioKey && (
                  <button
                    type="button"
                    onClick={stopActiveAudio}
                    className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    <Square className="h-3 w-3 fill-current" /> Stop
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDarkMode((v) => !v)}
                  aria-label="Toggle theme"
                  className={`inline-flex h-9 w-9 items-center justify-center rounded-full border ${
                    darkMode ? 'border-white/15 bg-white/5' : 'border-black/10 bg-[#F7F7F5]'
                  }`}
                >
                  {darkMode ? <Sun className="h-4 w-4 text-[#EDFC47]" /> : <Moon className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-full border border-black/10 dark:border-white/15"
                  aria-label="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </header>

            <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5 pb-28 sm:px-8 sm:py-6">
              {!sarvamConfigured && (
                <div className="mb-5 flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4 text-xs leading-relaxed">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-500 mt-0.5" />
                  <div>
                    <strong>Live Sarvam AI key required:</strong> Set <code className="font-mono">SARVAM_API_KEY</code> in
                    your environment (<a href="https://indus.sarvam.ai/key-management" target="_blank" rel="noreferrer" className="underline font-bold">indus.sarvam.ai</a>).
                  </div>
                </div>
              )}

              {statusError && (
                <div className="mb-5 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-600 dark:text-rose-300">
                  {statusError}
                </div>
              )}

              {/* ==================== TAB 1: FAMILY CIRCLE ==================== */}
              {tab === 'family' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <form onSubmit={handleAddMember} className="quo-card rounded-[24px] p-6 space-y-4 lg:col-span-5">
                    <div>
                      <h2 className="font-syne text-xl font-extrabold">Add Family Contact</h2>
                      <p className="mt-1 text-xs opacity-65">
                        Choose their mother tongue for automatic voice translation and spoken scam alerts.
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
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-sm"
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
                      className="quo-btn-lime inline-flex w-full items-center justify-center gap-2 rounded-full py-3 text-sm"
                    >
                      <Plus className="h-4 w-4" />
                      {busyKey === 'add_member' ? 'Adding…' : 'Add to Family Circle'}
                    </button>
                  </form>

                  <div className="space-y-4 lg:col-span-7">
                    <h2 className="font-syne text-xl font-extrabold">
                      Your Family Circle ({members.length})
                    </h2>
                    {members.length === 0 ? (
                      <div className="quo-card rounded-[24px] p-10 text-center text-sm opacity-65">
                        No family contacts yet. Add Mom, Dad, or a grandparent on the left to start
                        translating calls and shielding them from scams.
                      </div>
                    ) : (
                      <div className="grid gap-3.5 sm:grid-cols-2">
                        {members.map((m) => (
                          <div key={m.id} className="quo-card rounded-2xl p-5 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <div className="font-syne text-lg font-extrabold">{m.name}</div>
                                <div className="text-xs opacity-65">
                                  {m.relationship} · <span className="font-mono">{m.preferred_language}</span>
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
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  haptic();
                                  setSelectedMemberId(m.id);
                                  setTab('voice');
                                }}
                                className="flex-1 rounded-full bg-[#0A0A0A] dark:bg-white py-2.5 text-xs font-bold text-white dark:text-[#0A0A0A] hover:opacity-90 transition"
                              >
                                Voice Bridge →
                              </button>
                              {m.phone && (
                                <a
                                  href={`tel:${m.phone.replace(/\s+/g, '')}`}
                                  onClick={() => haptic(15)}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#EDFC47] px-4 py-2.5 text-xs font-extrabold text-[#0A0A0A]"
                                >
                                  <PhoneCall className="h-3.5 w-3.5" /> Call
                                </a>
                              )}
                            </div>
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
                    <div className="quo-card rounded-[24px] p-10 text-center space-y-3">
                      <p className="text-sm opacity-75">Add a family contact first to use the Voice Bridge.</p>
                      <button
                        type="button"
                        onClick={() => setTab('family')}
                        className="quo-btn-lime rounded-full px-5 py-2.5 text-xs"
                      >
                        Add Family Contact
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-6 lg:grid-cols-12">
                      <div className="quo-card rounded-[24px] p-6 space-y-4 lg:col-span-5">
                        <div>
                          <h2 className="font-syne text-xl font-extrabold">Voice Bridge</h2>
                          <p className="mt-1 text-xs opacity-65">
                            Saaras v3 (ASR) → Mayura v1 (Translate) → Bulbul v3 (Native Voice).
                          </p>
                        </div>

                        <div>
                          <label className="block text-xs font-bold opacity-80">Talking With</label>
                          <select
                            value={selectedMemberId ?? ''}
                            onChange={(e) => setSelectedMemberId(Number(e.target.value))}
                            className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-sm"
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
                            className={`rounded-full py-2.5 border ${
                              voiceDirection === 'outbound'
                                ? 'bg-[#0A0A0A] text-[#EDFC47] border-transparent dark:bg-[#EDFC47] dark:text-[#0A0A0A]'
                                : 'border-black/15 dark:border-white/15 opacity-70'
                            }`}
                          >
                            You → {selectedMember?.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoiceDirection('inbound')}
                            className={`rounded-full py-2.5 border ${
                              voiceDirection === 'inbound'
                                ? 'bg-[#0A0A0A] text-[#EDFC47] border-transparent dark:bg-[#EDFC47] dark:text-[#0A0A0A]'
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
                          className={`flex w-full items-center justify-center gap-2.5 rounded-full py-4 text-sm font-extrabold shadow-md transition ${
                            recording ? 'bg-rose-600 text-white animate-pulse' : 'quo-btn-lime'
                          }`}
                        >
                          {recording ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                          {recording
                            ? 'Stop & Translate Voice'
                            : busyKey === 'voice'
                            ? 'Running Saaras → Mayura → Bulbul…'
                            : 'Tap to Speak Live'}
                        </button>

                        <form onSubmit={handleSendVoiceText} className="space-y-3 pt-3 border-t border-black/10 dark:border-white/10">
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
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#0A0A0A] dark:bg-white py-3 text-xs font-bold text-white dark:text-[#0A0A0A] disabled:opacity-45"
                          >
                            <Send className="h-3.5 w-3.5" /> Translate &amp; Speak with Bulbul v3
                          </button>
                        </form>
                      </div>

                      <div className="space-y-3 lg:col-span-7">
                        <h3 className="font-syne text-lg font-extrabold">
                          Conversation Thread ({voiceMessages.length})
                        </h3>
                        {voiceMessages.length === 0 ? (
                          <div className="quo-card rounded-[24px] p-10 text-center text-sm opacity-65">
                            No voice notes with {selectedMember?.name} yet. Record your voice or
                            send a message to hear Bulbul v3 speak naturally in {selectedMember?.preferred_language}.
                          </div>
                        ) : (
                          voiceMessages.map((msg) => {
                            const audioKey = `voice:${msg.id}`;
                            const isPlaying = playingAudioKey === audioKey;
                            const hasAudio = Boolean(msg.audio_base64 || msg.has_audio);
                            return (
                              <div key={msg.id} className="quo-card rounded-2xl p-4 space-y-2.5">
                                <div className="flex items-center justify-between font-mono text-[11px] opacity-55">
                                  <span>
                                    {msg.source_language} → {msg.target_language} · {msg.latency_ms}ms
                                  </span>
                                  <span>{new Date(msg.created_at).toLocaleTimeString()}</span>
                                </div>
                                <p className="text-xs opacity-70">{msg.original_text}</p>
                                <p className="text-base font-bold">{msg.translated_text}</p>
                                {hasAudio && (
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleToggleAudio(audioKey, msg.audio_base64, () =>
                                          api.getVoiceAudio(msg.id)
                                        )
                                      }
                                      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                        isPlaying
                                          ? 'bg-rose-600 text-white'
                                          : 'bg-[#EDFC47] text-[#0A0A0A]'
                                      }`}
                                    >
                                      {isPlaying ? (
                                        <>
                                          <Square className="h-3 w-3 fill-current" /> Stop Audio
                                        </>
                                      ) : (
                                        <>
                                          <Volume2 className="h-3.5 w-3.5" /> Play Bulbul v3 Audio
                                        </>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleShareToFamily({
                                          key: audioKey,
                                          title: `Niva Voice Note (${msg.target_language})`,
                                          text: `${msg.translated_text}\n\n(Original: ${msg.original_text})`,
                                          inlineBase64: msg.audio_base64,
                                          fetcher: () => api.getVoiceAudio(msg.id),
                                        })
                                      }
                                      className="inline-flex items-center gap-1.5 rounded-full border border-black/15 dark:border-white/15 px-3.5 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10 transition"
                                    >
                                      <Share2 className="h-3.5 w-3.5" /> Share to WhatsApp
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* ==================== TAB 3: BILL & SCAM SHIELD ==================== */}
              {tab === 'shield' && (
                <div className="grid gap-6 lg:grid-cols-12">
                  <form onSubmit={handleRunBillShield} className="quo-card rounded-[24px] p-6 space-y-4 lg:col-span-5">
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDFC47] px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-[#0A0A0A]">
                        SARVAM PRISM 44MS + VISION + BULBUL
                      </span>
                      <h2 className="font-syne mt-2 text-xl font-extrabold">Bill &amp; Scam Shield</h2>
                      <p className="mt-1 text-xs opacity-65">
                        Upload a bill photo (JPEG/PNG/WebP) or paste a suspicious KYC SMS for instant
                        scam probability &amp; spoken parent warnings.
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
                          className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-xs"
                        >
                          {languages.map((l) => (
                            <option key={l.code} value={l.code}>
                              {l.label}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-bold opacity-80">For Family Contact</label>
                        <select
                          value={billMemberId}
                          onChange={(e) => setBillMemberId(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-xs"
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
                        Bill / Prescription Photo (Camera or Gallery)
                      </label>
                      <div className="mt-1.5 grid grid-cols-2 gap-2">
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-[#0A0A0A] dark:bg-white py-3 text-xs font-bold text-white dark:text-[#0A0A0A] hover:opacity-90">
                          <Camera className="h-4 w-4" />
                          Snap Photo
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            capture="environment"
                            onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                        <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-dashed border-black/25 dark:border-white/25 py-3 text-xs font-bold hover:bg-black/[0.03] dark:hover:bg-white/[0.04]">
                          <FileUp className="h-4 w-4" />
                          Gallery
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                      </div>
                      {billFile && billPreviewUrl && (
                        <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-black/10 dark:border-white/10 p-2">
                          <img
                            src={billPreviewUrl}
                            alt="Selected bill preview"
                            className="h-12 w-12 rounded-lg object-cover"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-xs font-bold">{billFile.name}</div>
                            <div className="text-[11px] opacity-60">
                              {(billFile.size / 1024).toFixed(0)} KB · Ready to scan
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBillFile(null)}
                            className="rounded-lg p-1.5 opacity-60 hover:opacity-100"
                            aria-label="Remove image"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      )}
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
                      className="quo-btn-lime w-full rounded-full py-3.5 text-sm shadow-md disabled:opacity-50"
                    >
                      {busyKey === 'shield'
                        ? 'Auditing with Prism + 105B + Bulbul…'
                        : 'Run 44ms Scam & Overcharge Audit'}
                    </button>
                  </form>

                  <div className="space-y-4 lg:col-span-7">
                    <h3 className="font-syne text-xl font-extrabold">Audit History ({audits.length})</h3>
                    {audits.length === 0 ? (
                      <div className="quo-card rounded-[24px] p-10 text-center text-sm opacity-65">
                        No bills or messages audited yet. Upload a bill photo or paste an SMS to see
                        calibrated Sarvam Prism probabilities and hear a native warning.
                      </div>
                    ) : (
                      audits.map((a) => {
                        const scamPct = Math.round(a.scam_probability * 100);
                        const overPct = Math.round(a.overcharge_probability * 100);
                        const audioKey = `audit:${a.id}`;
                        const isPlaying = playingAudioKey === audioKey;
                        const hasAudio = Boolean(a.audio_base64 || a.has_audio);
                        const badgeCls =
                          a.verdict === 'HIGH_RISK'
                            ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                            : a.verdict === 'CAUTION'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
                        return (
                          <div key={a.id} className="quo-card rounded-2xl p-5 space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="font-syne text-base font-extrabold">{a.title}</div>
                              <span className={`rounded-full px-3 py-0.5 font-mono text-[11px] font-extrabold ${badgeCls}`}>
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
                                  <div className="h-full rounded-full bg-rose-500" style={{ width: `${scamPct}%` }} />
                                </div>
                              </div>
                              <div>
                                <div className="flex justify-between font-bold">
                                  <span>Overcharge Risk</span>
                                  <span>{overPct}%</span>
                                </div>
                                <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
                                  <div className="h-full rounded-full bg-amber-500" style={{ width: `${overPct}%` }} />
                                </div>
                              </div>
                            </div>

                            <p className="text-xs opacity-75">{a.explanation_en}</p>
                            <div className="rounded-xl border border-black/10 dark:border-white/10 bg-[#F7F7F5] dark:bg-white/[0.04] p-3.5 text-sm font-semibold">
                              <div className="font-mono text-[10px] font-bold uppercase opacity-55">
                                Mother-Tongue Warning ({a.native_language})
                              </div>
                              <p className="mt-1">{a.explanation_native}</p>
                            </div>

                            {hasAudio && (
                              <div className="flex flex-wrap items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleAudio(audioKey, a.audio_base64, () =>
                                      api.getBillAudio(a.id)
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition ${
                                    isPlaying
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-[#EDFC47] text-[#0A0A0A]'
                                  }`}
                                >
                                  {isPlaying ? (
                                    <>
                                      <Square className="h-3 w-3 fill-current" /> Stop Audio Warning
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="h-3.5 w-3.5" /> Play Audio Warning
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleShareToFamily({
                                      key: audioKey,
                                      title: `Niva Scam Shield: ${a.title}`,
                                      text: `[${a.verdict}] ${a.explanation_native}\n\n${a.explanation_en}`,
                                      inlineBase64: a.audio_base64,
                                      fetcher: () => api.getBillAudio(a.id),
                                    })
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-full border border-black/15 dark:border-white/15 px-3.5 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10 transition"
                                >
                                  <Share2 className="h-3.5 w-3.5" /> Send Warning to Parents
                                </button>
                              </div>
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
                  <form onSubmit={handleCreateMemory} className="quo-card rounded-[24px] p-6 space-y-4 lg:col-span-5">
                    <div>
                      <h2 className="font-syne text-xl font-extrabold">Save a Family Memory</h2>
                      <p className="mt-1 text-xs opacity-65">
                        Log a recipe, doctor update, or promise — or let Sarvam 105B summarize it.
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
                        className="mt-1 w-full rounded-xl border border-black/15 dark:border-white/15 bg-white dark:bg-[#141414] px-3.5 py-2.5 text-sm"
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
                        className="h-4 w-4 accent-[#0A0A0A]"
                      />
                      <Sparkles className="h-3.5 w-3.5" />
                      Auto-summarize &amp; set follow-up date with Sarvam 105B
                    </label>

                    <button
                      type="submit"
                      disabled={busyKey === 'memory'}
                      className="quo-btn-lime w-full rounded-full py-3 text-sm"
                    >
                      {busyKey === 'memory' ? 'Saving…' : 'Save to Memory Vault'}
                    </button>
                  </form>

                  <div className="space-y-3 lg:col-span-7">
                    <h3 className="font-syne text-xl font-extrabold">
                      Living Family Timeline ({memories.length})
                    </h3>
                    {memories.length === 0 ? (
                      <div className="quo-card rounded-[24px] p-10 text-center text-sm opacity-65">
                        No family memories saved yet. Record a highlight or run a Bill &amp; Scam audit.
                      </div>
                    ) : (
                      memories.map((m) => (
                        <div
                          key={m.id}
                          className={`quo-card rounded-2xl p-4 flex items-start justify-between gap-3 ${
                            m.completed ? 'opacity-55' : ''
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <button
                              type="button"
                              onClick={() => handleToggleMemoryDone(m)}
                              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                                m.completed
                                  ? 'bg-[#EDFC47] border-[#EDFC47] text-[#0A0A0A]'
                                  : 'border-black/25 dark:border-white/25'
                              }`}
                            >
                              {m.completed ? <Check className="h-3 w-3" /> : null}
                            </button>
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-sm">{m.title}</span>
                                <span className="rounded-full bg-[#EDFC47] px-2 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#0A0A0A]">
                                  {m.category}
                                </span>
                              </div>
                              <p className="mt-1 text-xs opacity-75 leading-relaxed">{m.summary}</p>
                              {m.reminder_at && (
                                <div className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] font-semibold opacity-70">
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
            </main>
          </div>

          {/* Mobile Bottom Nav (Solid Jet-Black Bar + Active Lime Pill) */}
          <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t border-white/15 bg-[#0A0A0A] px-2 pt-2 pb-2 text-white shadow-[0_-8px_24px_rgba(0,0,0,0.22)] lg:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    haptic(10);
                    setTab(item.id);
                    setStatusError(null);
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-bold transition ${
                    active ? 'bg-[#EDFC47] text-[#0A0A0A]' : 'text-white/75 active:bg-white/10'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label.split(' ')[0]}</span>
                </button>
              );
            })}
          </nav>
        </div>
      )}

      {/* Post-Login Interactive Guided Walkthrough Tour */}
      <GuidedTourModal
        open={Boolean(user && showTour)}
        onSelectTab={(nextTab) => {
          haptic(10);
          setTab(nextTab);
        }}
        onFinish={finishTour}
      />

      {/* iOS / Browser Install Guide Sheet */}
      {showIosInstallHelp && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="quo-card w-full max-w-sm rounded-[28px] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-syne text-lg font-extrabold">Install Niva Mobile App</div>
              <button
                type="button"
                onClick={() => setShowIosInstallHelp(false)}
                className="rounded-full p-1.5 opacity-60 hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed opacity-75">
              Install Niva directly onto your Home Screen for full-screen native voice calls, camera
              bill scanning, and one-tap WhatsApp sharing:
            </p>
            <ol className="space-y-2 text-xs font-semibold">
              <li>1. On <strong>iPhone (Safari)</strong>: tap the <strong>Share</strong> button, then tap <strong>Add to Home Screen</strong>.</li>
              <li>2. On <strong>Android (Chrome)</strong>: tap the <strong>⋮ menu</strong>, then tap <strong>Install app</strong>.</li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosInstallHelp(false)}
              className="quo-btn-lime w-full rounded-full py-3 text-xs"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 right-4 lg:bottom-6 lg:right-6 z-50 rounded-full bg-[#0A0A0A] border border-[#EDFC47]/40 px-4 py-2.5 text-xs font-bold text-[#EDFC47] shadow-2xl">
          {toast}
        </div>
      )}
    </div>
  );
}
