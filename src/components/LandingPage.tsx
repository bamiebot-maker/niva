import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookHeart,
  CheckCircle2,
  Download,
  Globe2,
  Lock,
  Mic,
  Moon,
  PhoneCall,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import { NivaLogo } from './NivaLogo';

interface LandingPageProps {
  onLaunchApp: () => void;
  onInstallApp: () => void;
  isInstalled: boolean;
  sarvamConfigured: boolean;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

const SARVAM_ENGINES = [
  { name: 'Saaras v3', role: 'Code-mixed Indian speech recognition', tag: 'ASR' },
  { name: 'Mayura v1', role: 'Warm, modern-colloquial translation', tag: 'TRANSLATE' },
  { name: 'Bulbul v3', role: 'Expressive native Indian voice synthesis', tag: 'TTS' },
  { name: 'Sarvam Prism', role: '44ms calibrated scam & overcharge scoring', tag: '44MS' },
  { name: 'Document Vision', role: 'Bill & prescription image extraction', tag: 'VISION' },
  { name: 'Sarvam 105B', role: 'Plain-language audits & memory summaries', tag: 'LLM' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchApp,
  onInstallApp,
  isInstalled,
  sarvamConfigured,
  darkMode,
  onToggleDarkMode,
}) => {
  return (
    <div
      className={`min-h-screen overflow-x-clip transition-colors duration-200 ${
        darkMode ? 'bg-[#0A0A0A] text-white' : 'bg-white text-[#0A0A0A]'
      }`}
    >
      {/* Quo-Style Floating Top Navbar */}
      <header
        className={`safe-top fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl ${
          darkMode ? 'border-white/10 bg-[#0A0A0A]/90' : 'border-black/10 bg-white/95'
        }`}
      >
        <div className="mx-auto flex h-16 sm:h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex shrink-0 items-center text-left"
          >
            <NivaLogo size="sm" light={darkMode} />
          </button>

          <nav
            className={`hidden md:flex items-center gap-8 text-sm font-semibold ${
              darkMode ? 'text-white/70' : 'text-[#525252]'
            }`}
          >
            <a href="#workspace" className={darkMode ? 'hover:text-white' : 'hover:text-[#0A0A0A]'}>
              Product
            </a>
            <a href="#pillars" className={darkMode ? 'hover:text-white' : 'hover:text-[#0A0A0A]'}>
              Features
            </a>
            <a href="#stack" className={darkMode ? 'hover:text-white' : 'hover:text-[#0A0A0A]'}>
              Sarvam AI Stack
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-full border transition ${
                darkMode
                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                  : 'border-black/12 bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#ECECE8]'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#EDFC47]" /> : <Moon className="h-4 w-4" />}
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={onInstallApp}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 sm:px-4 py-2 text-xs sm:text-sm font-bold transition ${
                  darkMode
                    ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                    : 'border-black/12 bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#ECECE8]'
                }`}
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Install App</span>
                <span className="sm:hidden">Install</span>
              </button>
            )}

            <button
              type="button"
              onClick={onLaunchApp}
              className="quo-btn-lime inline-flex items-center gap-1.5 rounded-full px-3.5 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm shadow-sm"
            >
              <span>Open Niva</span>
              <ArrowUpRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Quo-Style Product-Led Hero */}
      <section className="pt-28 pb-14 sm:pt-36 sm:pb-24">
        <div className="mx-auto max-w-6xl px-4 text-center sm:px-8">
          <div
            className={`mb-5 sm:mb-7 inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-[11px] sm:text-xs font-bold tracking-wide ${
              darkMode
                ? 'border-white/15 bg-white/[0.05] text-white/90'
                : 'border-black/10 bg-[#F7F7F5] text-[#0A0A0A]'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                sarvamConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            SARVAM AI HACKATHON · CALL FAMILY MORE
          </div>

          <h1 className="font-syne mx-auto max-w-4xl text-[38px] font-extrabold leading-[1.06] tracking-[-0.04em] sm:text-6xl lg:text-[78px]">
            The family phone that speaks{' '}
            <span className="mt-1 inline-block rounded-xl sm:rounded-2xl bg-[#EDFC47] px-2.5 sm:px-3.5 py-0.5 text-[#0A0A0A]">
              every Indian tongue.
            </span>
          </h1>

          <p
            className={`mx-auto mt-5 sm:mt-7 max-w-2xl text-sm leading-relaxed sm:text-lg ${
              darkMode ? 'text-white/65' : 'text-[#525252]'
            }`}
          >
            Translate voice notes warmly across 11 Indian languages, audit confusing hospital bills
            &amp; KYC scam SMS in 44ms with spoken warnings, and keep every family memory safe.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
            <button
              type="button"
              onClick={onLaunchApp}
              className="quo-btn-lime inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3.5 sm:py-4 text-sm sm:text-base shadow-lg"
            >
              <span>Launch Family Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            {!isInstalled ? (
              <button
                type="button"
                onClick={onInstallApp}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-7 py-3.5 sm:py-4 text-sm sm:text-base font-bold transition ${
                  darkMode
                    ? 'border-white/20 bg-white/[0.06] text-white hover:bg-white/10'
                    : 'border-black/15 bg-[#0A0A0A] text-white hover:opacity-90'
                }`}
              >
                <Smartphone className="h-4 w-4 text-[#EDFC47]" />
                Install Mobile App
              </button>
            ) : (
              <a
                href="#stack"
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-7 py-3.5 sm:py-4 text-sm font-bold transition ${
                  darkMode
                    ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                    : 'border-black/12 bg-white text-[#0A0A0A] hover:bg-[#F7F7F5]'
                }`}
              >
                <Sparkles className="h-4 w-4" />
                Powered by 6 Sarvam Models
              </a>
            )}
          </div>

          {/* Quo-Style Interactive Shared Workspace Preview */}
          <div id="workspace" className="mt-12 sm:mt-16 text-left">
            <div className="overflow-hidden rounded-2xl sm:rounded-[28px] border border-black/15 bg-[#0A0A0A] text-white shadow-[0_24px_70px_rgba(0,0,0,0.22)]">
              {/* Window Top Bar */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 px-4 sm:px-6 py-3 text-xs text-white/55">
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20 shrink-0" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20 shrink-0" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20 shrink-0" />
                  <span className="ml-2 truncate font-mono text-[11px] text-white/60">niva · mobile &amp; web</span>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#EDFC47]/15 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#EDFC47]">
                  <PhoneCall className="h-3 w-3" /> 11 Languages Live
                </span>
              </div>

              {/* Responsive 3-Column Quo Shared Inbox Preview */}
              <div className="grid lg:grid-cols-12">
                {/* Contacts Strip (horizontal on mobile, left rail on desktop) */}
                <div className="border-b border-white/10 p-4 sm:p-5 lg:col-span-3 lg:border-b-0 lg:border-r">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-white/40">
                    Family Circle
                  </div>
                  <div className="mt-2.5 flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
                    <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-[#EDFC47] px-3.5 py-2.5 text-[#0A0A0A]">
                      <div>
                        <div className="text-xs sm:text-sm font-extrabold">Amma</div>
                        <div className="text-[10px] sm:text-[11px] font-semibold opacity-75">Hindi · Bulbul v3</div>
                      </div>
                      <Mic className="h-4 w-4 shrink-0" />
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-white/[0.05] px-3.5 py-2.5 text-white/80">
                      <div>
                        <div className="text-xs sm:text-sm font-bold">Appa</div>
                        <div className="text-[10px] sm:text-[11px] text-white/45">Tamil · Shield</div>
                      </div>
                      <ShieldAlert className="h-4 w-4 shrink-0 text-white/40" />
                    </div>
                    <div className="flex shrink-0 items-center justify-between gap-3 rounded-xl bg-white/[0.05] px-3.5 py-2.5 text-white/80">
                      <div>
                        <div className="text-xs sm:text-sm font-bold">Dadi</div>
                        <div className="text-[10px] sm:text-[11px] text-white/45">Punjabi · Vault</div>
                      </div>
                      <BookHeart className="h-4 w-4 shrink-0 text-white/40" />
                    </div>
                  </div>
                </div>

                {/* Center Live Voice Bridge Thread */}
                <div className="border-b border-white/10 p-4 sm:p-6 lg:col-span-5 lg:border-b-0 lg:border-r">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                      Voice Bridge · EN-IN → HI-IN
                    </span>
                    <span className="font-mono text-[10px] text-[#EDFC47]">Saaras → Mayura → Bulbul</span>
                  </div>
                  <div className="mt-4 space-y-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-3.5 sm:p-4">
                      <div className="text-[11px] font-semibold text-white/45">You spoke (English)</div>
                      <p className="mt-1 text-xs sm:text-sm text-white/90">
                        “Amma, did you take your morning medicine and rest well today?”
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#EDFC47]/35 bg-[#EDFC47]/10 p-3.5 sm:p-4">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#EDFC47]">
                        <span>Spoken in Hindi</span>
                        <span className="inline-flex items-center gap-1">
                          <Volume2 className="h-3.5 w-3.5" /> Bulbul v3
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm sm:text-base font-bold text-white">
                        “अम्मा, क्या आपने आज सुबह की दवाई ली और अच्छे से आराम किया?”
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right 44ms Bill & Scam Shield Panel */}
                <div className="p-4 sm:p-6 lg:col-span-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-white/45">
                      44ms Scam Shield
                    </span>
                    <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-rose-300">
                      HIGH RISK · 94%
                    </span>
                  </div>
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3">
                    <div className="text-xs font-semibold text-white/85">
                      Suspicious Bank KYC SMS Blocked
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-[94%] rounded-full bg-rose-500" />
                    </div>
                    <p className="text-xs leading-relaxed text-white/65">
                      Sarvam Prism flagged phishing urgency &amp; fake OTP link. Native spoken warning
                      ready to share straight to WhatsApp.
                    </p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#EDFC47]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Auto-logged to Memory Vault
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Crisp 3-Card Feature Grid */}
      <section
        id="pillars"
        className={`border-y py-16 sm:py-24 ${
          darkMode ? 'border-white/10 bg-[#111111]' : 'border-black/8 bg-[#F7F7F5]'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-extrabold uppercase tracking-[0.18em] opacity-55">
              BUILT FOR REAL FAMILIES
            </div>
            <h2 className="font-syne mt-2 text-2xl sm:text-4xl lg:text-5xl font-extrabold">
              Everything you need to stay close &amp; keep parents safe.
            </h2>
          </div>

          <div className="mt-10 grid gap-5 lg:grid-cols-3">
            <div className="quo-card rounded-2xl sm:rounded-[24px] p-6 sm:p-8 space-y-4">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDFC47] text-[#0A0A0A]">
                <Mic className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-xl sm:text-2xl font-extrabold">Cross-Language Voice Bridge</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Record on your phone in English or Hinglish. Saaras transcribes code-mixed speech,
                Mayura translates warmly, and Bulbul v3 speaks naturally in 11 Indian languages.
              </p>
            </div>

            <div className="quo-card rounded-2xl sm:rounded-[24px] p-6 sm:p-8 space-y-4">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#0A0A0A] text-[#EDFC47] dark:bg-white dark:text-[#0A0A0A]">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-xl sm:text-2xl font-extrabold">44ms Bill &amp; Scam Shield</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Snap a hospital bill photo with your camera or paste a suspicious KYC SMS. Sarvam
                Prism scores scam &amp; overcharge risk and reads a calm warning aloud.
              </p>
            </div>

            <div className="quo-card rounded-2xl sm:rounded-[24px] p-6 sm:p-8 space-y-4">
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EDFC47] text-[#0A0A0A]">
                <BookHeart className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-xl sm:text-2xl font-extrabold">Living Family Memory Vault</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Sarvam 105B turns call notes into recipes, doctor follow-ups, and gentle reminders
                so you never forget a promise made to Mom or Dad.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Jet-Black Sarvam 6-Engine Showcase */}
      <section id="stack" className="bg-[#0A0A0A] py-16 sm:py-24 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-5">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#EDFC47]">
                NATIVE SARVAM AI ARCHITECTURE
              </div>
              <h2 className="font-syne mt-2 text-2xl sm:text-4xl lg:text-5xl font-extrabold">
                6 Sarvam Products. Zero Mocks.
              </h2>
            </div>
            <div className="flex flex-wrap gap-2.5">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-3 text-xs sm:text-sm font-bold text-white hover:bg-white/10 transition"
                >
                  <Download className="h-4 w-4 text-[#EDFC47]" /> Install Mobile App
                </button>
              )}
              <button
                type="button"
                onClick={onLaunchApp}
                className="quo-btn-lime inline-flex items-center gap-2 rounded-full px-5 sm:px-6 py-3 text-xs sm:text-sm"
              >
                Open Workspace <ArrowUpRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-8 sm:mt-10 grid gap-3.5 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SARVAM_ENGINES.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-white/10 bg-[#141414] p-5 sm:p-6 transition hover:border-[#EDFC47]/45"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-syne text-base sm:text-lg font-extrabold text-white">{item.name}</span>
                  <span className="rounded-full bg-[#EDFC47]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#EDFC47]">
                    {item.tag}
                  </span>
                </div>
                <p className="mt-2 text-xs sm:text-sm text-white/65">{item.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Structured Quo-Style Footer */}
      <footer className="safe-bottom border-t border-white/10 bg-[#0A0A0A] pt-14 pb-10 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="grid gap-10 pb-10 border-b border-white/10 sm:grid-cols-2 lg:grid-cols-12">
            <div className="lg:col-span-5 space-y-3">
              <NivaLogo size="md" light />
              <p className="max-w-sm text-xs sm:text-sm leading-relaxed text-white/55">
                Cross-language family call companion and 44ms bill/scam shield built natively on
                Sarvam AI for the Year-End Hackathon.
              </p>
              {!isInstalled && (
                <button
                  type="button"
                  onClick={onInstallApp}
                  className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#EDFC47] px-4 py-2 text-xs font-extrabold text-[#0A0A0A]"
                >
                  <Download className="h-3.5 w-3.5" /> Install on Android / iPhone
                </button>
              )}
            </div>

            <div className="lg:col-span-3 space-y-2.5 text-xs">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-white/40">
                Workspace
              </div>
              <ul className="space-y-2 text-white/70">
                <li>
                  <button type="button" onClick={onLaunchApp} className="hover:text-[#EDFC47]">
                    Family Circle
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onLaunchApp} className="hover:text-[#EDFC47]">
                    Cross-Language Voice Bridge
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onLaunchApp} className="hover:text-[#EDFC47]">
                    44ms Bill &amp; Scam Shield
                  </button>
                </li>
                <li>
                  <button type="button" onClick={onLaunchApp} className="hover:text-[#EDFC47]">
                    Living Memory Vault
                  </button>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-4 space-y-2.5 text-xs">
              <div className="font-mono text-[11px] font-bold uppercase tracking-wider text-white/40">
                Security &amp; Infrastructure
              </div>
              <div className="space-y-2 text-white/65">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-[#EDFC47]" /> Private Postgres persistence &amp; HttpOnly auth
                </div>
                <div className="flex items-center gap-2">
                  <Globe2 className="h-3.5 w-3.5 text-[#EDFC47]" /> 11 Indian languages via Sarvam AI
                </div>
                <div className="flex items-center gap-2">
                  <Smartphone className="h-3.5 w-3.5 text-[#EDFC47]" /> Installable mobile PWA with WhatsApp share
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[11px] text-white/45">
            <span>© {new Date().getFullYear()} Niva · Built for Sarvam AI Year-End Hackathon</span>
            <span className="font-mono">Saaras v3 · Mayura v1 · Bulbul v3 · Prism · 105B</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
