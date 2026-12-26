import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookHeart,
  CheckCircle2,
  Mic,
  ShieldAlert,
  Smartphone,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { NivaLogo } from './NivaLogo';

export type TourTabId = 'family' | 'voice' | 'shield' | 'memories';

const INTRO_SLIDES = [
  {
    icon: Mic,
    badge: 'STEP 1 · VOICE BRIDGE',
    title: 'Speak in English. Parents hear their mother tongue.',
    body: 'Record a quick voice note or type a message. Niva transcribes with Saaras, translates warmly with Mayura, and speaks aloud in 11 Indian languages using Bulbul v3.',
    highlight: 'Hindi · Tamil · Telugu · Bengali · Marathi · Gujarati · Kannada · Malayalam · Punjabi · Odia',
  },
  {
    icon: ShieldAlert,
    badge: 'STEP 2 · 44MS SCAM SHIELD',
    title: 'Stop fake KYC scams & confusing hospital bills.',
    body: 'Snap a bill photo with your phone camera or paste a suspicious SMS. Sarvam Prism scores scam & overcharge risk in 44ms and generates a calm spoken warning you can share to WhatsApp.',
    highlight: 'Camera Bill Scan · Calibrated Risk Score · Native Audio Warning',
  },
  {
    icon: BookHeart,
    badge: 'STEP 3 · MEMORY VAULT',
    title: 'Never forget a recipe, checkup, or promise.',
    body: 'Log quick notes after calling home. Sarvam 105B automatically organizes health updates, family recipes, and follow-up dates so staying close feels effortless.',
    highlight: '100% Private Account · Synced Across Mobile & Web',
  },
];

export const FirstTimeIntro: React.FC<{
  onComplete: () => void;
  darkMode: boolean;
}> = ({ onComplete, darkMode }) => {
  const [step, setStep] = useState(0);
  const slide = INTRO_SLIDES[step];
  const Icon = slide.icon;
  const isLast = step === INTRO_SLIDES.length - 1;

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between px-5 py-8 sm:items-center sm:justify-center ${
        darkMode ? 'bg-[#0A0A0A] text-white' : 'bg-[#F7F7F5] text-[#0A0A0A]'
      }`}
    >
      <div className="mx-auto flex w-full max-w-md items-center justify-between">
        <NivaLogo size="sm" light={darkMode} />
        <button
          type="button"
          onClick={onComplete}
          className="rounded-full px-3 py-1.5 text-xs font-bold opacity-60 hover:opacity-100"
        >
          Skip intro
        </button>
      </div>

      <div className="mx-auto my-auto w-full max-w-md py-6">
        <div className="quo-card rounded-[28px] p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <span className="inline-flex h-13 w-13 items-center justify-center rounded-2xl bg-[#EDFC47] p-3 text-[#0A0A0A] shadow-sm">
              <Icon className="h-6 w-6" />
            </span>
            <span className="rounded-full bg-black/5 dark:bg-white/10 px-3 py-1 font-mono text-[10px] font-extrabold tracking-wider">
              {slide.badge}
            </span>
          </div>

          <div className="space-y-2.5">
            <h2 className="font-syne text-2xl sm:text-3xl font-extrabold leading-tight">
              {slide.title}
            </h2>
            <p className="text-sm leading-relaxed opacity-75">{slide.body}</p>
          </div>

          <div className="rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] px-4 py-3 font-mono text-[11px] font-semibold opacity-80">
            {slide.highlight}
          </div>

          {/* Progress Dots */}
          <div className="flex items-center justify-center gap-2 pt-1">
            {INTRO_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  idx === step ? 'w-8 bg-[#EDFC47]' : 'w-2 bg-black/20 dark:bg-white/25'
                }`}
              />
            ))}
          </div>

          {/* Navigation Buttons */}
          <div className="flex items-center gap-2.5 pt-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-black/15 dark:border-white/15 px-4 py-3.5 text-xs font-bold"
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onComplete() : setStep((s) => s + 1))}
              className="quo-btn-lime inline-flex flex-1 items-center justify-center gap-2 rounded-full py-3.5 text-sm shadow-md"
            >
              {isLast ? 'Continue to Account' : 'Next'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mx-auto w-full max-w-md text-center font-mono text-[11px] opacity-45">
        {step + 1} / {INTRO_SLIDES.length} · Powered by Sarvam AI
      </div>
    </div>
  );
};

interface TourStep {
  tab: TourTabId;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body: string;
  actionTip: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    tab: 'family',
    icon: Users,
    title: '1. Add Your Family Circle',
    body: 'Start here by adding Mom, Dad, or a grandparent along with their mother tongue and phone number.',
    actionTip: 'Once added, you can call them in 1 tap or open their Voice Bridge.',
  },
  {
    tab: 'voice',
    icon: Mic,
    title: '2. Translate Your Voice Live',
    body: 'Tap "Tap to Speak Live" (or type a note) to translate between English/Hinglish and 11 Indian languages with natural Bulbul v3 audio.',
    actionTip: 'Use "Share to WhatsApp" to send the translated audio note directly to their phone.',
  },
  {
    tab: 'shield',
    icon: ShieldAlert,
    title: '3. Audit Bills & Suspicious SMS',
    body: 'Tap "Snap Photo" with your phone camera on any bill, or paste a suspicious bank/KYC SMS to get a 44ms Scam & Overcharge score.',
    actionTip: 'High-risk alerts are automatically saved to your Memory Vault with a spoken parent warning.',
  },
  {
    tab: 'memories',
    icon: BookHeart,
    title: '4. Save Family Memories & Follow-Ups',
    body: 'Write a quick highlight after every call — check "Auto-summarize with Sarvam 105B" to turn raw notes into recipes, health updates, and reminders.',
    actionTip: 'Tap the circle next to any reminder to mark it completed.',
  },
  {
    tab: 'family',
    icon: Smartphone,
    title: '5. Install Niva on Your Home Screen',
    body: 'Tap the electric-lime "Install" button in the top bar anytime to add Niva as a full-screen mobile app. Use the red "Stop" button whenever you want to stop voice playback.',
    actionTip: 'You can replay this guided tour anytime from the "? Guide" button in the top bar.',
  },
];

export const GuidedTourModal: React.FC<{
  open: boolean;
  onSelectTab: (tab: TourTabId) => void;
  onFinish: () => void;
}> = ({ open, onSelectTab, onFinish }) => {
  const [idx, setIdx] = useState(0);

  if (!open) return null;

  const current = TOUR_STEPS[idx];
  const Icon = current.icon;
  const isLast = idx === TOUR_STEPS.length - 1;

  const goTo = (nextIdx: number) => {
    setIdx(nextIdx);
    onSelectTab(TOUR_STEPS[nextIdx].tab);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-4 backdrop-blur-[2px]">
      <div className="quo-card w-full max-w-md rounded-[28px] p-6 space-y-4 border-2 border-[#EDFC47]/70 shadow-2xl">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EDFC47] px-3 py-1 font-mono text-[10px] font-extrabold text-[#0A0A0A]">
            <Sparkles className="h-3 w-3" /> QUICK TOUR · {idx + 1} OF {TOUR_STEPS.length}
          </span>
          <button
            type="button"
            onClick={onFinish}
            aria-label="Skip tour"
            className="rounded-full p-1.5 opacity-55 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/10 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-[#EDFC47] transition-all duration-300"
            style={{ width: `${((idx + 1) / TOUR_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="flex items-start gap-3.5 pt-1">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#0A0A0A] text-[#EDFC47] dark:bg-[#EDFC47] dark:text-[#0A0A0A]">
            <Icon className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h3 className="font-syne text-lg font-extrabold leading-snug">{current.title}</h3>
            <p className="text-xs sm:text-sm leading-relaxed opacity-75">{current.body}</p>
          </div>
        </div>

        <div className="flex items-start gap-2 rounded-2xl border border-black/10 dark:border-white/10 bg-black/[0.03] dark:bg-white/[0.04] px-3.5 py-2.5 text-xs font-semibold">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
          <span>{current.actionTip}</span>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onFinish}
            className="px-2 py-2 text-xs font-bold opacity-55 hover:opacity-100"
          >
            Skip
          </button>
          <div className="flex items-center gap-2">
            {idx > 0 && (
              <button
                type="button"
                onClick={() => goTo(idx - 1)}
                className="inline-flex items-center gap-1 rounded-full border border-black/15 dark:border-white/15 px-4 py-2.5 text-xs font-bold"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? onFinish() : goTo(idx + 1))}
              className="quo-btn-lime inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs shadow-sm"
            >
              {isLast ? 'Finish Tour' : 'Next'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
