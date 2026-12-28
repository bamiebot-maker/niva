# Niva — Cross-Language Family Call Companion & 44ms Bill/Scam Shield

> Built for the **Sarvam AI Year-End Hackathon (Call Family More Track)**  
> **Live Production App:** [https://niva-tau.vercel.app](https://niva-tau.vercel.app)

Niva bridges English & Hinglish with **11 Indian languages** using **6 native Sarvam AI products** — letting families exchange warm mother-tongue voice notes, audit confusing hospital bills or scam SMS in 44ms with spoken warnings, and preserve shared family memories.

## Key Features
- **Voice Bridge:** Speak or type in English/Hinglish → translated into 11 Indian languages with warm colloquial phrasing + natural spoken playback and 1-tap WhatsApp sharing.
- **44ms Bill & Scam Shield:** Snap a photo of a hospital bill or paste a suspicious SMS for instant scam/overcharge scoring, plain-language explanation, and spoken alerts.
- **Family Memory Vault:** Automatically logs translated family notes and bill checks in a shared timeline backed by Neon Postgres.
- **Installable Mobile PWA & Guided Onboarding:** Install directly to Android/iOS home screen, with a full-page 3-slide first-time welcome intro and a 5-step interactive post-login tour.

## Sarvam AI Products Used
1. **Saaras (`saaras:v3`)** — Automatic speech recognition for code-mixed Indian speech (`/speech-to-text`).
2. **Mayura (`mayura:v1`)** — Warm, modern-colloquial translation across 11 Indian languages (`/translate`).
3. **Bulbul (`bulbul:v3`)** — Natural Indian-language text-to-speech playback (`/text-to-speech`).
4. **Sarvam Prism (`sarvam-prism`)** — 44ms System-1 calibrated scam & overcharge probability scoring (`/v2/systemone`).
5. **Document AI / Vision** — Extracts line items, amounts, and links from uploaded bill/prescription photos.
6. **Sarvam 105B (`sarvam-105b`)** — Plain-language bill explanations and Family Memory Vault summarization (`/v1/chat/completions`).

## Environment Variables
Copy `.env.example` to `.env.local` and configure:

| Variable | Required | Description |
| :--- | :---: | :--- |
| `SARVAM_API_KEY` | Yes | Your Sarvam AI subscription key from `https://indus.sarvam.ai/key-management` |
| `SARVAM_API_BASE_URL` | No | Default: `https://api.sarvam.ai` |
| `SARVAM_STT_MODEL` | No | Default: `saaras:v3` |
| `SARVAM_TRANSLATE_MODEL` | No | Default: `mayura:v1` |
| `DATABASE_URL` | Prod | Neon Postgres connection string for serverless persistence (falls back to SQLite locally) |
| `SARVAM_TTS_MODEL` | No | Default: `bulbul:v3` |
| `SARVAM_LLM_MODEL` | No | Default: `sarvam-105b` |
| `SARVAM_PRISM_MODEL` | No | Default: `sarvam-prism` |
| `PORT` | No | Backend API port (default: `4090`) |
| `NIVA_DB_PATH` | No | SQLite database file path (default: `./data/niva.sqlite`) |

> **Zero Mocks Policy:** If `SARVAM_API_KEY` is not set, AI endpoints explicitly return `503 SARVAM_API_KEY_MISSING` rather than fabricated data.

## Local Setup & Run
```bash
npm install
cp .env.example .env.local
# Add your real SARVAM_API_KEY to .env.local

# Terminal 1 — Backend API (http://127.0.0.1:4090)
npm run dev:api

# Terminal 2 — Frontend UI (http://localhost:5179)
npm run dev
```

## Verification & Testing
```bash
npm run lint     # ESLint across src, server, tests
npm run build    # TypeScript typecheck + Vite production bundle
npm test         # Full Vitest Unit + Integration + Security + E2E suite
npm run verify   # Runs lint + build + test together
```

## Production Deployment
Build the frontend (`npm run build`) and start the Express server (`npx tsx server/index.ts`), which serves both `/api/*` and the compiled `dist/` SPA. Configure `SARVAM_API_KEY` and `NODE_ENV=production` in your host (Render, Railway, Fly.io, etc.).
