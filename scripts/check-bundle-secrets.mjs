#!/usr/bin/env node
// Fails if the production bundle contains anything that looks like a privileged credential.
// Run after `npm run build`. Publishable keys (sb_publishable_) and the anon role are expected.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = join(process.cwd(), 'dist');
const patterns = [
  { name: 'Supabase secret key', re: /sb_secret_[A-Za-z0-9_-]{10,}/ },
  {
    name: 'service_role JWT',
    re: /eyJ[A-Za-z0-9_-]+\.eyJ[A-Za-z0-9_-]*c2VydmljZV9yb2xl[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+/,
  },
  { name: '"service_role" literal', re: /["']service_role["']/ },
  { name: 'SUPABASE_SECRET / SERVICE_ROLE env name', re: /SUPABASE_(SECRET|SERVICE_ROLE)_KEY/ },
  { name: 'private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'SMTP password assignment', re: /SMTP_PASS(WORD)?\s*[:=]/i },
];

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

let files;
try {
  files = walk(dist).filter((f) => /\.(js|css|html|map|json|txt)$/.test(f));
} catch {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}
let found = 0;
for (const f of files) {
  const text = readFileSync(f, 'utf8');
  for (const { name, re } of patterns) {
    if (re.test(text)) {
      console.error(`✗ ${name} found in ${f}`);
      found++;
    }
  }
}
if (found) process.exit(1);
console.log(`✓ No privileged secrets found in ${files.length} built files.`);
