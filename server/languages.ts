export interface SupportedLanguage {
  code: string;
  label: string;
  nativeLabel: string;
  defaultSpeaker: string;
}

export const SUPPORTED_LANGUAGES: readonly SupportedLanguage[] = [
  { code: 'en-IN', label: 'English (India)', nativeLabel: 'English', defaultSpeaker: 'priya' },
  { code: 'hi-IN', label: 'Hindi', nativeLabel: 'हिन्दी', defaultSpeaker: 'ritu' },
  { code: 'ta-IN', label: 'Tamil', nativeLabel: 'தமிழ்', defaultSpeaker: 'kavitha' },
  { code: 'te-IN', label: 'Telugu', nativeLabel: 'తెలుగు', defaultSpeaker: 'shreya' },
  { code: 'bn-IN', label: 'Bengali', nativeLabel: 'বাংলা', defaultSpeaker: 'ishita' },
  { code: 'mr-IN', label: 'Marathi', nativeLabel: 'मराठी', defaultSpeaker: 'pooja' },
  { code: 'gu-IN', label: 'Gujarati', nativeLabel: 'ગુજરાતી', defaultSpeaker: 'neha' },
  { code: 'kn-IN', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ', defaultSpeaker: 'kavya' },
  { code: 'ml-IN', label: 'Malayalam', nativeLabel: 'മലയാളം', defaultSpeaker: 'roopa' },
  { code: 'pa-IN', label: 'Punjabi', nativeLabel: 'ਪੰਜਾਬੀ', defaultSpeaker: 'simran' },
  { code: 'od-IN', label: 'Odia', nativeLabel: 'ଓଡ଼ିଆ', defaultSpeaker: 'shruti' },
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
      defaultSpeaker: 'ritu',
    }
  );
}
