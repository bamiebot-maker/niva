import fs from 'node:fs';
import path from 'node:path';
import { createApp } from './app.js';

// Load .env.local if present (without external dotenv dependency)
const envPath = path.join(process.cwd(), '.env.local');
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

const port = Number(process.env.PORT || 4090);
const app = createApp();

app.listen(port, () => {
  console.log(`Niva server listening on http://127.0.0.1:${port}`);
});
