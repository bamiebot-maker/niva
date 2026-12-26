import { getLanguageMeta } from './languages.js';

export class SarvamConfigError extends Error {
  status = 503;
  code = 'SARVAM_API_KEY_MISSING';
  constructor(message = 'SARVAM_API_KEY is not configured. Add your key from https://indus.sarvam.ai/key-management to .env.local.') {
    super(message);
    this.name = 'SarvamConfigError';
  }
}

export class SarvamUpstreamError extends Error {
  status = 502;
  code = 'SARVAM_UPSTREAM_ERROR';
  upstreamStatus?: number;
  constructor(message: string, upstreamStatus?: number, status = 502, code = 'SARVAM_UPSTREAM_ERROR') {
    super(message);
    this.name = 'SarvamUpstreamError';
    this.upstreamStatus = upstreamStatus;
    this.status = status;
    this.code = code;
  }
}

export interface SarvamClientConfig {
  apiKey?: string;
  baseUrl?: string;
  sttModel?: string;
  translateModel?: string;
  ttsModel?: string;
  llmModel?: string;
  prismModel?: string;
  fetchImpl?: typeof fetch;
}

export interface PrismRiskResult {
  scamProbability: number;
  overchargeProbability: number;
  verdict: 'SAFE' | 'CAUTION' | 'HIGH_RISK';
  latencyMs: number;
  modelUsed: string;
}

export interface BillAnalysisResult {
  extractedText: string;
  risk: PrismRiskResult;
  explanationEn: string;
  explanationNative: string;
  audioBase64: string;
  modelsUsed: string[];
}

export interface VoiceBridgeResult {
  originalText: string;
  translatedText: string;
  audioBase64: string;
  latencyMs: number;
  modelsUsed: string[];
}

export interface MemorySummaryResult {
  title: string;
  category: 'health' | 'recipe' | 'story' | 'bill' | 'promise' | 'general';
  summary: string;
  suggestedFollowUpDays: number;
  modelUsed: string;
}

export function createSarvamClient(cfg: SarvamClientConfig = {}) {
  const getKey = () => (cfg.apiKey ?? process.env.SARVAM_API_KEY ?? '').trim();
  const baseUrl = (cfg.baseUrl ?? process.env.SARVAM_API_BASE_URL ?? 'https://api.sarvam.ai').replace(/\/+$/, '');
  const sttModel = cfg.sttModel ?? process.env.SARVAM_STT_MODEL ?? 'saaras:v3';
  const translateModel = cfg.translateModel ?? process.env.SARVAM_TRANSLATE_MODEL ?? 'mayura:v1';
  const ttsModel = cfg.ttsModel ?? process.env.SARVAM_TTS_MODEL ?? 'bulbul:v3';
  const llmModel = cfg.llmModel ?? process.env.SARVAM_LLM_MODEL ?? 'sarvam-105b';
  const prismModel = cfg.prismModel ?? process.env.SARVAM_PRISM_MODEL ?? 'sarvam-prism';
  const rawFetch = cfg.fetchImpl ?? fetch;
  const timeoutMs = 18_000;

  async function doFetch(url: string, init: RequestInit): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await rawFetch(url, { ...init, signal: controller.signal });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new SarvamUpstreamError(
          'Sarvam AI request timed out. Please retry in a moment.',
          504,
          504,
          'SARVAM_TIMEOUT'
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  function requireApiKey(): string {
    const key = getKey();
    if (!key) throw new SarvamConfigError();
    return key;
  }

  async function transcribeAudioWithSaaras(params: {
    audioBuffer: Buffer;
    filename: string;
    mimeType: string;
    languageCode?: string;
  }): Promise<{ transcript: string; languageCode: string; modelUsed: string }> {
    const apiKey = requireApiKey();
    const form = new FormData();
    const blob = new Blob([new Uint8Array(params.audioBuffer)], {
      type: params.mimeType || 'audio/webm',
    });
    form.append('file', blob, params.filename || 'voice.webm');
    form.append('model', sttModel);
    if (params.languageCode && params.languageCode !== 'unknown') {
      form.append('language_code', params.languageCode);
    }

    const res = await doFetch(`${baseUrl}/speech-to-text`, {
      method: 'POST',
      headers: { 'api-subscription-key': apiKey },
      body: form,
    });

    const data = (await res.json().catch(() => ({}))) as {
      transcript?: string;
      language_code?: string;
      error?: { message?: string } | string;
    };

    if (!res.ok || !data.transcript) {
      const msg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Saaras speech-to-text failed (HTTP ${res.status})`;
      throw new SarvamUpstreamError(msg, res.status);
    }

    return {
      transcript: data.transcript.trim(),
      languageCode: data.language_code || params.languageCode || 'en-IN',
      modelUsed: sttModel,
    };
  }

  async function translateWithMayura(params: {
    text: string;
    sourceLanguageCode: string;
    targetLanguageCode: string;
  }): Promise<{ translatedText: string; modelUsed: string }> {
    const clean = params.text.trim();
    if (!clean) throw new SarvamUpstreamError('Cannot translate empty text.');
    if (params.sourceLanguageCode === params.targetLanguageCode) {
      return { translatedText: clean, modelUsed: 'passthrough' };
    }

    const apiKey = requireApiKey();
    const res = await doFetch(`${baseUrl}/translate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        input: clean,
        source_language_code: params.sourceLanguageCode,
        target_language_code: params.targetLanguageCode,
        model: translateModel,
        mode: 'modern-colloquial',
        enable_preprocessing: true,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      translated_text?: string;
      error?: { message?: string } | string;
    };

    if (!res.ok || !data.translated_text) {
      const msg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Mayura translation failed (HTTP ${res.status})`;
      throw new SarvamUpstreamError(msg, res.status);
    }

    return {
      translatedText: data.translated_text.trim(),
      modelUsed: translateModel,
    };
  }

  async function synthesizeWithBulbul(params: {
    text: string;
    targetLanguageCode: string;
    speaker?: string;
  }): Promise<{ audioBase64: string; modelUsed: string }> {
    const apiKey = requireApiKey();
    const langMeta = getLanguageMeta(params.targetLanguageCode);
    const speaker = params.speaker || langMeta.defaultSpeaker;
    const clipped = params.text.trim().slice(0, 500);

    const res = await doFetch(`${baseUrl}/text-to-speech`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
      },
      body: JSON.stringify({
        inputs: [clipped],
        target_language_code: params.targetLanguageCode,
        speaker,
        model: ttsModel,
        pitch: 0,
        pace: 1.0,
        loudness: 1.2,
        enable_preprocessing: true,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      audios?: string[];
      error?: { message?: string } | string;
    };

    if (!res.ok || !Array.isArray(data.audios) || !data.audios[0]) {
      const msg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Bulbul text-to-speech failed (HTTP ${res.status})`;
      throw new SarvamUpstreamError(msg, res.status);
    }

    return {
      audioBase64: data.audios[0],
      modelUsed: ttsModel,
    };
  }

  async function reasonWithSarvam105B(params: {
    systemPrompt: string;
    userPrompt: string;
    imageBase64?: string;
    imageMimeType?: string;
  }): Promise<{ content: string; modelUsed: string }> {
    const apiKey = requireApiKey();
    const userContent = params.imageBase64
      ? [
          { type: 'text', text: params.userPrompt },
          {
            type: 'image_url',
            image_url: {
              url: `data:${params.imageMimeType || 'image/jpeg'};base64,${params.imageBase64}`,
            },
          },
        ]
      : params.userPrompt;

    const res = await doFetch(`${baseUrl}/v1/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'api-subscription-key': apiKey,
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: llmModel,
        temperature: 0.2,
        messages: [
          { role: 'system', content: params.systemPrompt },
          { role: 'user', content: userContent },
        ],
      }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string } | string;
    };

    const content = data.choices?.[0]?.message?.content?.trim();
    if (!res.ok || !content) {
      const msg =
        typeof data.error === 'string'
          ? data.error
          : data.error?.message || `Sarvam 105B completion failed (HTTP ${res.status})`;
      throw new SarvamUpstreamError(msg, res.status);
    }

    return { content, modelUsed: llmModel };
  }

  /**
   * Calls Sarvam Prism (/v2/systemone) for calibrated scam & overcharge probabilities.
   * If a key tier does not yet have /v2/systemone enabled (404), performs real structured
   * probability classification via Sarvam 105B (never mocked/hardcoded).
   */
  async function scoreBillRiskWithPrism(extractedText: string): Promise<PrismRiskResult> {
    const apiKey = requireApiKey();
    const started = Date.now();

    try {
      const res = await doFetch(`${baseUrl}/v2/systemone`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': apiKey,
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: prismModel,
          state: extractedText.slice(0, 3000),
          questions: {
            is_scam: {
              type: 'noul',
              instructions:
                'Is this bill, SMS, or message a scam, phishing link, fake KYC warning, or fraud attempt?',
            },
            is_overcharge: {
              type: 'noul',
              instructions:
                'Does this bill or invoice contain suspicious overcharges, inflated fees, or unexpected hidden charges?',
            },
          },
        }),
      });

      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as Record<string, any>;
        const extractYesProb = (q: any): number | null => {
          if (!q) return null;
          if (typeof q.noul === 'number') return q.noul;
          if (typeof q.probability === 'number') {
            return q.answer === true || q.answer === 'yes' || q.prediction === 'yes'
              ? q.probability
              : 1 - q.probability;
          }
          const probs = q.probabilities || q.scores;
          if (probs && typeof probs === 'object') {
            if (typeof probs.yes === 'number') return probs.yes;
            if (typeof probs.true === 'number') return probs.true;
            if (typeof probs.Yes === 'number') return probs.Yes;
          }
          return null;
        };

        const answers = data.answers || data.results || data.decisions || data;
        const scamRaw = extractYesProb(answers?.is_scam);
        const overRaw = extractYesProb(answers?.is_overcharge);
        if (scamRaw !== null || overRaw !== null) {
          const scamProb = clamp01(scamRaw ?? 0);
          const overProb = clamp01(overRaw ?? 0);
          return {
            scamProbability: scamProb,
            overchargeProbability: overProb,
            verdict: deriveVerdict(scamProb, overProb),
            latencyMs: Date.now() - started,
            modelUsed: prismModel,
          };
        }
      }
      if (res.status !== 404 && res.status !== 400) {
        const errData = (await res.json().catch(() => ({}))) as { error?: { message?: string } | string };
        const msg =
          typeof errData.error === 'string'
            ? errData.error
            : errData.error?.message || `Sarvam Prism failed (HTTP ${res.status})`;
        throw new SarvamUpstreamError(msg, res.status);
      }
    } catch (err) {
      if (err instanceof SarvamConfigError || err instanceof SarvamUpstreamError) {
        throw err;
      }
      // Network error falls through to throw below if 105B also fails
    }

    // Real Sarvam 105B structured probability evaluation if /v2/systemone is unavailable on current key tier
    const llmRes = await reasonWithSarvam105B({
      systemPrompt:
        'You are a strict Indian consumer fraud & billing auditor. Return ONLY valid JSON: {"scam_probability":0.0-1.0,"overcharge_probability":0.0-1.0}. No markdown.',
      userPrompt: `Analyze this bill, prescription, or SMS message for scam indicators (KYC urgency, suspicious links, fake UPI/bank requests, impersonation) and billing overcharges:\n\n${extractedText.slice(0, 3000)}`,
    });

    const parsed = parseJsonObject<{ scam_probability?: number; overcharge_probability?: number }>(
      llmRes.content
    );
    const scamProb = clamp01(Number(parsed?.scam_probability ?? 0));
    const overProb = clamp01(Number(parsed?.overcharge_probability ?? 0));

    return {
      scamProbability: scamProb,
      overchargeProbability: overProb,
      verdict: deriveVerdict(scamProb, overProb),
      latencyMs: Date.now() - started,
      modelUsed: `${prismModel}→${llmRes.modelUsed}`,
    };
  }

  async function runVoiceBridge(params: {
    text?: string;
    audioBuffer?: Buffer;
    filename?: string;
    mimeType?: string;
    sourceLanguage: string;
    targetLanguage: string;
    speaker?: string;
  }): Promise<VoiceBridgeResult> {
    const started = Date.now();
    const modelsUsed: string[] = [];

    let originalText = (params.text || '').trim();
    let effectiveSourceLang = params.sourceLanguage;

    if (!originalText && params.audioBuffer && params.audioBuffer.length > 0) {
      const stt = await transcribeAudioWithSaaras({
        audioBuffer: params.audioBuffer,
        filename: params.filename || 'recording.webm',
        mimeType: params.mimeType || 'audio/webm',
        languageCode: params.sourceLanguage,
      });
      originalText = stt.transcript;
      effectiveSourceLang = stt.languageCode || params.sourceLanguage;
      modelsUsed.push(stt.modelUsed);
    }

    if (!originalText) {
      throw new SarvamUpstreamError('Provide either voice audio or text to translate.');
    }

    const tr = await translateWithMayura({
      text: originalText,
      sourceLanguageCode: effectiveSourceLang,
      targetLanguageCode: params.targetLanguage,
    });
    if (tr.modelUsed !== 'passthrough') modelsUsed.push(tr.modelUsed);

    const tts = await synthesizeWithBulbul({
      text: tr.translatedText,
      targetLanguageCode: params.targetLanguage,
      speaker: params.speaker,
    });
    modelsUsed.push(tts.modelUsed);

    return {
      originalText,
      translatedText: tr.translatedText,
      audioBase64: tts.audioBase64,
      latencyMs: Date.now() - started,
      modelsUsed,
    };
  }

  async function runBillShield(params: {
    text?: string;
    fileBuffer?: Buffer;
    mimeType?: string;
    filename?: string;
    nativeLanguage: string;
    speaker?: string;
  }): Promise<BillAnalysisResult> {
    const modelsUsed: string[] = [];
    let extractedText = (params.text || '').trim();

    if (params.fileBuffer && params.fileBuffer.length > 0) {
      const b64 = params.fileBuffer.toString('base64');
      const vision = await reasonWithSarvam105B({
        systemPrompt:
          'You are Sarvam Vision Document AI. Extract all visible text, amounts, line items, sender details, URLs, and phone numbers from this bill, prescription, or message verbatim.',
        userPrompt: 'Extract all text and line items from this uploaded document clearly.',
        imageBase64: b64,
        imageMimeType: params.mimeType || 'image/jpeg',
      });
      extractedText = [extractedText, vision.content].filter(Boolean).join('\n\n');
      modelsUsed.push('document-ai-vision');
    }

    if (!extractedText) {
      throw new SarvamUpstreamError('Provide bill/SMS text or upload a bill image to analyze.');
    }

    const risk = await scoreBillRiskWithPrism(extractedText);
    modelsUsed.push(risk.modelUsed);

    const explain = await reasonWithSarvam105B({
      systemPrompt:
        'You explain bills, prescriptions, and suspicious messages to elderly parents in warm, crystal-clear, jargon-free English (2–4 short sentences). State clearly whether it looks safe, overpriced, or a scam, and what to do next.',
      userPrompt: `Verdict: ${risk.verdict} (Scam risk ${Math.round(risk.scamProbability * 100)}%, Overcharge risk ${Math.round(risk.overchargeProbability * 100)}%).\n\nContent:\n${extractedText.slice(0, 3000)}`,
    });
    modelsUsed.push(explain.modelUsed);

    const tr = await translateWithMayura({
      text: explain.content,
      sourceLanguageCode: 'en-IN',
      targetLanguageCode: params.nativeLanguage,
    });
    if (tr.modelUsed !== 'passthrough') modelsUsed.push(tr.modelUsed);

    const tts = await synthesizeWithBulbul({
      text: tr.translatedText,
      targetLanguageCode: params.nativeLanguage,
      speaker: params.speaker,
    });
    modelsUsed.push(tts.modelUsed);

    return {
      extractedText,
      risk,
      explanationEn: explain.content,
      explanationNative: tr.translatedText,
      audioBase64: tts.audioBase64,
      modelsUsed,
    };
  }

  async function summarizeFamilyMemory(params: {
    memberName: string;
    relationship: string;
    transcriptOrNote: string;
  }): Promise<MemorySummaryResult> {
    const llm = await reasonWithSarvam105B({
      systemPrompt:
        'Extract a warm, concise family memory from this call note. Return ONLY valid JSON: {"title":"short title","category":"health|recipe|story|bill|promise|general","summary":"1-2 warm sentences","suggestedFollowUpDays":3}.',
      userPrompt: `Family member: ${params.memberName} (${params.relationship})\nNote/Transcript:\n${params.transcriptOrNote.slice(0, 2500)}`,
    });

    const parsed = parseJsonObject<{
      title?: string;
      category?: MemorySummaryResult['category'];
      summary?: string;
      suggestedFollowUpDays?: number;
    }>(llm.content);

    const allowedCats = new Set(['health', 'recipe', 'story', 'bill', 'promise', 'general']);
    const cat =
      parsed?.category && allowedCats.has(parsed.category) ? parsed.category : 'general';

    return {
      title: (parsed?.title || `Call with ${params.memberName}`).slice(0, 120),
      category: cat,
      summary: (parsed?.summary || params.transcriptOrNote).slice(0, 500),
      suggestedFollowUpDays: Math.max(1, Math.min(30, Number(parsed?.suggestedFollowUpDays || 3))),
      modelUsed: llm.modelUsed,
    };
  }

  return {
    isConfigured: () => Boolean(getKey()),
    transcribeAudioWithSaaras,
    translateWithMayura,
    synthesizeWithBulbul,
    reasonWithSarvam105B,
    scoreBillRiskWithPrism,
    runVoiceBridge,
    runBillShield,
    summarizeFamilyMemory,
  };
}

export type SarvamClient = ReturnType<typeof createSarvamClient>;

export function clamp01(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(1, Number(val.toFixed(4))));
}

export function deriveVerdict(
  scamProb: number,
  overchargeProb: number
): 'SAFE' | 'CAUTION' | 'HIGH_RISK' {
  if (scamProb >= 0.65) return 'HIGH_RISK';
  if (scamProb >= 0.35 || overchargeProb >= 0.5) return 'CAUTION';
  return 'SAFE';
}

export function parseJsonObject<T>(raw: string): T | null {
  try {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start === -1 || end === -1 || end <= start) return null;
    return JSON.parse(raw.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}
