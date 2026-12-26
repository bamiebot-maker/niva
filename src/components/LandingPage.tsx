import React from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  BookHeart,
  CheckCircle2,
  Globe2,
  Lock,
  Mic,
  Moon,
  PhoneCall,
  ShieldAlert,
  Sparkles,
  Sun,
  Volume2,
} from 'lucide-react';
import { NivaLogo } from './NivaLogo';

interface LandingPageProps {
  onLaunchApp: () => void;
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
        className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl ${
          darkMode ? 'border-white/10 bg-[#0A0A0A]/85' : 'border-black/8 bg-white/90'
        }`}
      >
        <div className="mx-auto flex h-[74px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center text-left"
          >
            <NivaLogo size="md" light={darkMode} />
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

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition ${
                darkMode
                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                  : 'border-black/12 bg-[#F7F7F5] text-[#0A0A0A] hover:bg-[#ECECE8]'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4 text-[#EDFC47]" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className="quo-btn-lime inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm shadow-sm"
            >
              <span>Open Niva</span>
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Quo-Style Product-Led Hero */}
      <section className="pt-[132px] pb-16 sm:pt-[152px] sm:pb-24">
        <div className="mx-auto max-w-6xl px-5 text-center sm:px-8">
          <div
            className={`mb-7 inline-flex items-center gap-2.5 rounded-full border px-4 py-1.5 text-xs font-bold tracking-wide ${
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
            SARVAM AI YEAR-END HACKATHON · CALL FAMILY MORE
          </div>

          <h1 className="font-syne mx-auto max-w-4xl text-5xl font-extrabold leading-[1.01] tracking-[-0.045em] sm:text-7xl lg:text-[82px]">
            The family phone that speaks{' '}
            <span className="inline-block rounded-2xl bg-[#EDFC47] px-3 py-0.5 text-[#0A0A0A]">
              every Indian tongue.
            </span>
          </h1>

          <p
            className={`mx-auto mt-7 max-w-2xl text-base leading-relaxed sm:text-xl ${
              darkMode ? 'text-white/65' : 'text-[#525252]'
            }`}
          >
            Niva translates voice notes warmly across 11 Indian languages, audits confusing hospital
            bills &amp; KYC scam SMS in 44ms with spoken warnings, and keeps every family memory safe.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <button
              type="button"
              onClick={onLaunchApp}
              className="quo-btn-lime inline-flex items-center gap-2.5 rounded-full px-8 py-4 text-base shadow-lg"
            >
              <span>Launch Family Workspace</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <a
              href="#stack"
              className={`inline-flex items-center gap-2 rounded-full border px-7 py-4 text-sm font-bold transition ${
                darkMode
                  ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                  : 'border-black/12 bg-white text-[#0A0A0A] hover:bg-[#F7F7F5]'
              }`}
            >
              <Sparkles className="h-4 w-4" />
              Powered by 6 Sarvam Models
            </a>
          </div>

          {/* Quo-Style Interactive Shared Workspace Preview */}
          <div id="workspace" className="mt-16 text-left">
            <div className="overflow-hidden rounded-[28px] border border-black/15 bg-[#0A0A0A] text-white shadow-[0_32px_90px_rgba(0,0,0,0.22)]">
              {/* Window Top Bar */}
              <div className="flex items-center justify-between border-b border-white/10 px-6 py-3.5 text-xs text-white/55">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/20" />
                  <span className="ml-3 font-mono text-[11px] text-white/60">niva · family workspace</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDFC47]/15 px-3 py-0.5 font-mono text-[11px] font-bold text-[#EDFC47]">
                  <PhoneCall className="h-3 w-3" /> 11 Indian Languages Live
                </span>
              </div>

              {/* 3-Column Quo Shared Inbox Preview */}
              <div className="grid lg:grid-cols-12">
                {/* Left Rail */}
                <div className="border-b border-white/10 p-5 lg:col-span-3 lg:border-b-0 lg:border-r">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-white/40">
                    Family Circle
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between rounded-xl bg-[#EDFC47] px-3.5 py-2.5 text-[#0A0A0A]">
                      <div>
                        <div className="text-sm font-extrabold">Amma</div>
                        <div className="text-[11px] font-semibold opacity-75">Hindi · Bulbul v3</div>
                      </div>
                      <Mic className="h-4 w-4" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-white/80">
                      <div>
                        <div className="text-sm font-bold">Appa</div>
                        <div className="text-[11px] text-white/45">Tamil · Bill Shield</div>
                      </div>
                      <ShieldAlert className="h-4 w-4 text-white/40" />
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white/[0.04] px-3.5 py-2.5 text-white/80">
                      <div>
                        <div className="text-sm font-bold">Dadi</div>
                        <div className="text-[11px] text-white/45">Punjabi · Vault</div>
                      </div>
                      <BookHeart className="h-4 w-4 text-white/40" />
                    </div>
                  </div>
                </div>

                {/* Center Live Voice Bridge Thread */}
                <div className="p-6 lg:col-span-5 lg:border-r lg:border-white/10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-white/45">
                      Voice Bridge · EN-IN → HI-IN
                    </span>
                    <span className="font-mono text-[11px] text-[#EDFC47]">Saaras → Mayura → Bulbul</span>
                  </div>
                  <div className="mt-5 space-y-3.5">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4">
                      <div className="text-[11px] font-semibold text-white/45">You spoke (English)</div>
                      <p className="mt-1 text-sm text-white/90">
                        “Amma, did you take your morning medicine and rest well today?”
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#EDFC47]/35 bg-[#EDFC47]/10 p-4">
                      <div className="flex items-center justify-between text-[11px] font-bold text-[#EDFC47]">
                        <span>Translated &amp; Spoken in Hindi</span>
                        <span className="inline-flex items-center gap-1">
                          <Volume2 className="h-3.5 w-3.5" /> Bulbul v3 Audio
                        </span>
                      </div>
                      <p className="mt-1.5 text-base font-bold text-white">
                        “अम्मा, क्या आपने आज सुबह की दवाई ली और अच्छे से आराम किया?”
                      </p>
                    </div>
                  </div>
                </div>

                {/* Right 44ms Bill & Scam Shield Panel */}
                <div className="p-6 lg:col-span-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-white/45">
                      44ms Scam Shield
                    </span>
                    <span className="rounded-full bg-rose-500/20 px-2.5 py-0.5 font-mono text-[10px] font-extrabold text-rose-300">
                      HIGH RISK · 94%
                    </span>
                  </div>
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.04] p-4 space-y-3">
                    <div className="text-xs font-semibold text-white/80">
                      Suspicious Bank KYC SMS Detected
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full w-[94%] rounded-full bg-rose-500" />
                    </div>
                    <p className="text-xs leading-relaxed text-white/65">
                      Sarvam Prism flagged phishing urgency &amp; fake OTP link. Native spoken warning
                      delivered automatically to your parent.
                    </p>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#EDFC47]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Auto-logged to Family Memory Vault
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
        className={`border-y py-20 sm:py-24 ${
          darkMode ? 'border-white/10 bg-[#111111]' : 'border-black/8 bg-[#F7F7F5]'
        }`}
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="max-w-2xl">
            <div className="text-xs font-extrabold uppercase tracking-[0.18em] opacity-55">
              BUILT FOR REAL FAMILIES
            </div>
            <h2 className="font-syne mt-2 text-3xl font-extrabold sm:text-5xl">
              Everything you need to stay close &amp; keep parents safe.
            </h2>
          </div>

          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            <div className="quo-card rounded-[24px] p-8 space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDFC47] text-[#0A0A0A]">
                <Mic className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-2xl font-extrabold">Cross-Language Voice Bridge</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Record your voice in English or Hinglish. Saaras transcribes code-mixed speech,
                Mayura translates warmly, and Bulbul v3 speaks naturally in 11 Indian languages.
              </p>
            </div>

            <div className="quo-card rounded-[24px] p-8 space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A0A0A] text-[#EDFC47] dark:bg-white dark:text-[#0A0A0A]">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-2xl font-extrabold">44ms Bill &amp; Scam Shield</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Upload a hospital bill photo or paste a suspicious KYC SMS. Sarvam Prism scores
                scam &amp; overcharge risk and reads a calm warning aloud in your parent&apos;s tongue.
              </p>
            </div>

            <div className="quo-card rounded-[24px] p-8 space-y-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EDFC47] text-[#0A0A0A]">
                <BookHeart className="h-5 w-5" />
              </div>
              <h3 className="font-syne text-2xl font-extrabold">Living Family Memory Vault</h3>
              <p className={`text-sm leading-relaxed ${darkMode ? 'text-white/65' : 'text-[#525252]'}`}>
                Sarvam 105B turns call notes into recipes, doctor follow-ups, and gentle reminders
                so you never forget a promise made to Mom or Dad.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Jet-Black Sarvam 6-Engine Showcase */}
      <section id="stack" className="bg-[#0A0A0A] py-20 text-white sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#EDFC47]">
                NATIVE SARVAM AI ARCHITECTURE
              </div>
              <h2 className="font-syne mt-2 text-3xl font-extrabold sm:text-5xl">
                6 Sarvam Products. Zero Mocks.
              </h2>
            </div>
            <button
              type="button"
              onClick={onLaunchApp}
              className="quo-btn-lime inline-flex items-center gap-2 rounded-full px-6 py-3.5 text-sm"
            >
              Open Niva Workspace <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SARVAM_ENGINES.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-white/10 bg-[#141414] p-6 transition hover:border-[#EDFC47]/45"
              >
                <div className="flex items-center justify-between">
                  <span className="font-syne text-lg font-extrabold text-white">{item.name}</span>
                  <span className="rounded-full bg-[#EDFC47]/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#EDFC47]">
                    {item.tag}
                  </span>
                </div>
                <p className="mt-2 text-sm text-white/65">{item.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#0A0A0A] py-12 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <NivaLogo size="md" light />
            <p className="mt-2 text-xs text-white/50">
              Call Family More · Powered by Sarvam AI (Saaras v3, Mayura v1, Bulbul v3, Prism, Vision, 105B)
            </p>
          </div>
          <div className="flex items-center gap-5 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5 text-[#EDFC47]" /> Private Postgres Persistence
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#EDFC47]" /> 11 Indian Languages
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
