export interface SupportedLanguage {
  code: string;
  label: string;
  nativeLabel: string;
  defaultSpeaker: string;
}

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  { code: 'en-IN', label: 'English (India)', nativeLabel: 'English', defaultSpeaker: 'anushka' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी', defaultSpeaker: 'anushka' },
  { code: 'ta-IN', label: 'Tamil', nativeLabel: 'தமிழ்', defaultSpeaker: 'manisha' },
  { code: 'te-IN', label: 'Telugu', nativeLabel: 'తెలుగు', defaultSpeaker: 'vidya' },
  { code: 'bn-IN', label: 'Bengali', nativeLabel: 'বাংলা', defaultSpeaker: 'arya' },
  { code: 'mr-IN', label: 'Marathi', nativeLabel: 'मराठी', defaultSpeaker: 'anushka' },
  { code: 'gu-IN', label: 'Gujarati', nativeLabel: 'ગુજરાતી', defaultSpeaker: 'manisha' },
  { code: 'kn-IN', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', defaultSpeaker: 'vidya' },
  { code: 'ml-IN', label: 'Malayalam', nativeLabel: 'മലയാളം', defaultSpeaker: 'arya' },
  { code: 'pa-IN', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', defaultSpeaker: 'abhilash' },
  { code: 'od-IN', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', defaultSpeaker: 'karun' },
] as const;

export const SUPPORTED_LANGUAGE_CODES = new Set(SUPPORTED_LANGUAGES.map((l) => l.code));

export function isSupportedLanguage(code: string): boolean {
  return SUPPORTED_LANGUAGE_CODES.has(code);
}

export function getLanguageMeta(code: string): SupportedLanguage {
  return (
    SUPPORTED_LANGUAGES.find((l) => l.code === code) || {
      code: 'hi-IN',
      label: 'Hindi',
      nativeLabel: 'हिन्दी',
      defaultSpeaker: 'anushka',
    }
  );
}
