import fs from 'node:fs';
import { createSarvamClient } from '../server/sarvam.js';

for (const l of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) {
  const m = l.match(/^([^#=]+)=(.*)$/);
  if (m && !process.env[m[1].trim()]) process.env[m[1].trim()] = m[2].trim();
}

const client = createSarvamClient();

const tr = await client.translateWithMayura({
  text: 'Amma, did you take your morning medicine?',
  sourceLanguageCode: 'en-IN',
  targetLanguageCode: 'hi-IN',
});
console.log('MAYURA_OK:', JSON.stringify(tr));

const tts = await client.synthesizeWithBulbul({
  text: tr.translatedText,
  targetLanguageCode: 'hi-IN',
});
console.log('BULBUL_OK: audioBase64Length=' + tts.audioBase64.length + ' model=' + tts.modelUsed);

const risk = await client.scoreBillRiskWithPrism(
  'URGENT: Your SBI KYC is blocked. Click http://sbi-kyc-update.xyz and share your OTP now.'
);
console.log('PRISM_OK:', JSON.stringify(risk));

const mem = await client.summarizeFamilyMemory({
  memberName: 'Amma',
  relationship: 'Mother',
  transcriptOrNote:
    'Amma shared her ginger rasam recipe and asked me to call after her Thursday doctor checkup.',
});
console.log('SARVAM_105B_OK:', JSON.stringify(mem));
