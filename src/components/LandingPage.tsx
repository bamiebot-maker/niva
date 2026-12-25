import React from 'react';
import {
  ArrowUpRight,
  BookHeart,
  FileSearch,
  Globe2,
  HeartHandshake,
  Mic,
  Moon,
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

const SARVAM_STACK = [
  { name: 'Saaras v3', role: 'Code-Mixed Indian ASR' },
  { name: 'Mayura v1', role: 'Warm Native Translation' },
  { name: 'Bulbul v2', role: 'Natural Indian Voice TTS' },
  { name: 'Sarvam Prism', role: '44ms Scam Probability API' },
  { name: 'Document AI', role: 'Bill & Prescription Vision' },
  { name: 'Sarvam 105B', role: 'Family Memory Reasoning' },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onLaunchApp,
  sarvamConfigured,
  darkMode,
  onToggleDarkMode,
}) => {
  return (
    <div
      className={`min-h-screen overflow-x-clip transition-colors duration-300 ${
        darkMode ? 'bg-[#09080D] text-white' : 'bg-[#FAF7F2] text-[#111018]'
      }`}
    >
      {/* Floating Editorial Header */}
      <header
        className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl transition-colors ${
          darkMode ? 'border-white/10 bg-[#09080D]/80' : 'border-[#EAE2D6] bg-white/85'
        }`}
      >
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center text-left"
          >
            <NivaLogo size="md" light={darkMode} />
          </button>

          <nav
            className={`hidden md:flex items-center gap-8 text-[15px] font-medium ${
              darkMode ? 'text-white/75' : 'text-[#57534E]'
            }`}
          >
            <a href="#pillars" className={darkMode ? 'hover:text-white' : 'hover:text-[#111018]'}>
              Features
            </a>
            <a href="#stack" className={darkMode ? 'hover:text-white' : 'hover:text-[#111018]'}>
              Sarvam Stack
            </a>
            <a href="#how" className={darkMode ? 'hover:text-white' : 'hover:text-[#111018]'}>
              How It Works
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-full border transition ${
                darkMode
                  ? 'border-white/15 bg-white/5 text-white/80 hover:bg-white/10'
                  : 'border-[#E7DDD0] bg-[#FFF7ED] text-[#C2410C] hover:bg-[#FFEDD5]'
              }`}
            >
              {darkMode ? <Sun className="h-4 w-4 text-amber-300" /> : <Moon className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onLaunchApp}
              className={`group inline-flex items-center gap-3 rounded-full py-1.5 pl-5 pr-1.5 text-sm font-semibold shadow-lg transition hover:scale-[1.02] ${
                darkMode ? 'bg-white text-[#09080D]' : 'bg-[#111018] text-white'
              }`}
            >
              <span>Open Niva</span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  darkMode ? 'bg-[#09080D] text-white' : 'bg-white text-[#111018]'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Architectural Hero */}
      <section
        className={`relative flex min-h-[90vh] items-center justify-center overflow-hidden pt-[96px] pb-20 ${
          darkMode ? 'bg-[#09080D]' : 'bg-[#FAF7F2]'
        }`}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: darkMode
              ? 'radial-gradient(ellipse 75% 60% at 15% 85%, rgba(234, 88, 12, 0.34), transparent 60%), radial-gradient(ellipse 68% 55% at 86% 20%, rgba(13, 148, 136, 0.32), transparent 58%)'
              : 'radial-gradient(ellipse 75% 60% at 15% 85%, rgba(249, 115, 22, 0.18), transparent 60%), radial-gradient(ellipse 68% 55% at 86% 20%, rgba(13, 148, 136, 0.16), transparent 58%)',
          }}
        />

        <div className="relative z-10 mx-auto max-w-5xl px-5 text-center sm:px-8">
          <div
            className={`mb-7 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide backdrop-blur-md ${
              darkMode
                ? 'border-white/15 bg-white/[0.06] text-white/85'
                : 'border-[#FDBA74]/60 bg-white/90 text-[#9A3412] shadow-sm'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                sarvamConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
              }`}
            />
            Sarvam AI Year-End Hackathon · Call Family More Track
          </div>

          <h1
            className={`font-syne text-5xl font-semibold leading-[1.04] tracking-[-0.03em] sm:text-7xl lg:text-[80px] ${
              darkMode ? 'text-white' : 'text-[#111018]'
            }`}
          >
            Call home in any language.
            <br />
            Shield parents from scams.
          </h1>

          <p
            className={`mx-auto mt-7 max-w-2xl text-base leading-relaxed sm:text-lg ${
              darkMode ? 'text-white/75' : 'text-[#57534E]'
            }`}
          >
            Niva bridges English &amp; Hinglish with 10+ Indian languages using Sarvam AI — translating
            voice notes warmly, auditing confusing hospital bills &amp; scam SMS in 44ms, and preserving
            every family story.
          </p>

          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
            <button
              type="button"
              onClick={onLaunchApp}
              className={`group inline-flex items-center gap-4 rounded-full py-2 pl-7 pr-2 text-base font-semibold shadow-2xl transition hover:scale-[1.02] ${
                darkMode ? 'bg-white text-[#09080D]' : 'bg-[#111018] text-white'
              }`}
            >
              <span>Start Your Family Hub</span>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-full transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 ${
                  darkMode ? 'bg-[#09080D] text-white' : 'bg-white text-[#111018]'
                }`}
              >
                <ArrowUpRight className="h-5 w-5" />
              </span>
            </button>

            <a
              href="#pillars"
              className={`inline-flex items-center gap-2 rounded-full border px-7 py-3.5 text-sm font-semibold transition ${
                darkMode
                  ? 'border-white/20 bg-white/5 text-white hover:bg-white/10'
                  : 'border-[#E7DDD0] bg-white text-[#111018] hover:bg-[#FFF7ED]'
              }`}
            >
              <Sparkles className="h-4 w-4 text-[#EA580C]" />
              Explore 6 Sarvam Engines
            </a>
          </div>
        </div>
      </section>

      {/* 4-Card Pastel Bento Grid */}
      <section id="pillars" className="bg-white py-20 text-[#111018] sm:py-24">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="grid gap-5 lg:grid-cols-12">
            {/* Large Left Card: Warm Apricot */}
            <div className="flex flex-col justify-between rounded-[28px] bg-[#FFF1E6] p-8 sm:p-10 lg:col-span-6">
              <div>
                <div className="mb-7 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EA580C]/15 text-[#C2410C]">
                  <Mic className="h-6 w-6" />
                </div>
                <h2 className="font-syne text-3xl font-semibold tracking-tight text-[#111018]">
                  Cross-Language Voice Bridge
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#44403C]">
                  Speak naturally in English or Hinglish. Saaras transcribes code-mixed speech,
                  Mayura translates warmly, and Bulbul speaks in Hindi, Tamil, Telugu, Bengali,
                  Marathi, Gujarati, Kannada, Malayalam, Punjabi, or Odia.
                </p>
              </div>
              <div className="mt-8 rounded-2xl bg-[#111018] p-5 text-white">
                <div className="flex items-center justify-between text-xs text-white/60">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#FB923C]">
                    <Volume2 className="h-4 w-4" /> Saaras → Mayura → Bulbul
                  </span>
                  <span className="font-mono">11 Indian Languages</span>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white/[0.06] p-3">
                    <div className="text-[10px] uppercase text-white/45">You speak (EN-IN)</div>
                    <div className="mt-1 font-medium text-white/90">
                      Record live mic or type a note
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#0D9488]/20 border border-[#0D9488]/40 p-3">
                    <div className="text-[10px] uppercase text-[#5EEAD4]">Parents hear (HI/TA/TE…)</div>
                    <div className="mt-1 font-medium text-white">
                      Warm native Bulbul audio playback
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column */}
            <div className="grid gap-5 lg:col-span-6">
              <div className="rounded-[28px] bg-[#E6FAF7] p-8 sm:p-10">
                <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0D9488]/15 text-[#0F766E]">
                  <ShieldAlert className="h-6 w-6" />
                </div>
                <h3 className="font-syne text-2xl font-semibold text-[#111018] sm:text-3xl">
                  44ms Bill &amp; Scam Shield
                </h3>
                <p className="mt-3 text-[15px] leading-relaxed text-[#44403C]">
                  Upload any hospital bill, prescription, or suspicious KYC SMS. Document AI extracts
                  line items, Sarvam Prism computes calibrated Scam &amp; Overcharge probabilities, and
                  Bulbul warns parents out loud in their mother tongue.
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="rounded-[28px] bg-[#FEF9C3] p-8">
                  <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#CA8A04]/15 text-[#A16207]">
                    <BookHeart className="h-6 w-6" />
                  </div>
                  <h3 className="font-syne text-2xl font-semibold text-[#111018]">
                    Family Memory Vault
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
                    Sarvam 105B turns call notes into recipes, health follow-ups, and gentle reminders
                    so you never forget a promise made to Mom or Dad.
                  </p>
                </div>

                <div className="rounded-[28px] bg-[#F3E8FF] p-8">
                  <div className="mb-6 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED]/15 text-[#6D28D9]">
                    <HeartHandshake className="h-6 w-6" />
                  </div>
                  <h3 className="font-syne text-2xl font-semibold text-[#111018]">
                    Private By Design
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-[#44403C]">
                    Every family circle is isolated per authenticated account with scrypt password
                    hashing and zero shared or demo data.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Deep Teal Sarvam Stack Strip */}
      <section id="stack" className="bg-[#0F766E] py-20 text-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-teal-200">
                BUILT NATIVELY ON SARVAM AI
              </div>
              <h2 className="font-syne mt-2 text-3xl font-semibold sm:text-5xl">
                6 Sarvam Products. One Family Hub.
              </h2>
            </div>
            <button
              type="button"
              onClick={onLaunchApp}
              className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#0F766E] shadow-lg hover:opacity-95 transition"
            >
              Launch Niva Now <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SARVAM_STACK.map((item) => (
              <div
                key={item.name}
                className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md"
              >
                <div className="font-syne text-lg font-bold text-white">{item.name}</div>
                <div className="mt-1 text-sm text-teal-100">{item.role}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="how" className="bg-[#09080D] py-14 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 sm:flex-row sm:items-center sm:px-8">
          <div>
            <NivaLogo size="md" light />
            <p className="mt-2 text-xs text-white/55">
              Call Family More · Powered by Sarvam AI (Saaras, Mayura, Bulbul, Prism, Vision, 105B)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-white/60">
            <span className="inline-flex items-center gap-1.5">
              <FileSearch className="h-3.5 w-3.5 text-[#F97316]" /> Zero Mocks
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Globe2 className="h-3.5 w-3.5 text-[#14B8A6]" /> 11 Indian Languages
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
