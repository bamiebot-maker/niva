import { describe, expect, it } from 'vitest';
import { generateSessionToken, hashPassword, hashToken, verifyPassword } from '../server/crypto';
import { getLanguageMeta, isSupportedLanguage, SUPPORTED_LANGUAGES } from '../server/languages';
import {
  clamp01,
  createSarvamClient,
  deriveVerdict,
  parseJsonObject,
  SarvamConfigError,
} from '../server/sarvam';

describe('Crypto & Auth Primitives', () => {
  it('hashes passwords with unique salts and verifies in constant time', () => {
    const h1 = hashPassword('NivaFamily2026!');
    const h2 = hashPassword('NivaFamily2026!');
    expect(h1).not.toBe(h2);
    expect(h1.startsWith('scrypt$')).toBe(true);
    expect(verifyPassword('NivaFamily2026!', h1)).toBe(true);
    expect(verifyPassword('WrongPass2026!', h1)).toBe(false);
    expect(verifyPassword('NivaFamily2026!', 'malformed-hash')).toBe(false);
  });

  it('generates high-entropy session tokens with matching SHA-256 hashes', () => {
    const t1 = generateSessionToken();
    const t2 = generateSessionToken();
    expect(t1.raw).not.toBe(t2.raw);
    expect(t1.raw.startsWith('niva_')).toBe(true);
    expect(hashToken(t1.raw)).toBe(t1.hash);
  });
});

describe('Indian Language Registry', () => {
  it('supports 11 Indian languages + English and rejects unknown codes', () => {
    expect(SUPPORTED_LANGUAGES.length).toBe(11);
    expect(isSupportedLanguage('hi-IN')).toBe(true);
    expect(isSupportedLanguage('ta-IN')).toBe(true);
    expect(isSupportedLanguage('xx-ZZ')).toBe(false);
    expect(getLanguageMeta('ta-IN').defaultSpeaker).toBe('manisha');
  });
});

describe('Sarvam Risk & Utility Helpers', () => {
  it('clamps probabilities cleanly to [0, 1]', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(1.8)).toBe(1);
    expect(clamp01(0.84231)).toBe(0.8423);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it('derives accurate SAFE / CAUTION / HIGH_RISK verdicts', () => {
    expect(deriveVerdict(0.1, 0.15)).toBe('SAFE');
    expect(deriveVerdict(0.4, 0.2)).toBe('CAUTION');
    expect(deriveVerdict(0.1, 0.6)).toBe('CAUTION');
    expect(deriveVerdict(0.88, 0.1)).toBe('HIGH_RISK');
  });

  it('extracts JSON objects safely from LLM responses', () => {
    expect(parseJsonObject<{ a: number }>('Sure! {"a": 42} hope that helps')).toEqual({ a: 42 });
    expect(parseJsonObject('not json')).toBeNull();
  });

  it('throws SarvamConfigError (503) when SARVAM_API_KEY is missing', async () => {
    const client = createSarvamClient({ apiKey: '' });
    expect(client.isConfigured()).toBe(false);
    await expect(
      client.translateWithMayura({
        text: 'Hello Mom',
        sourceLanguageCode: 'en-IN',
        targetLanguageCode: 'hi-IN',
      })
    ).rejects.toBeInstanceOf(SarvamConfigError);
  });
});
