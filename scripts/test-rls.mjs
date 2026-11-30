#!/usr/bin/env node
// Runs the SQL/RLS test suite against a throwaway Postgres:
//   1. applies the Supabase shim (auth.uid(), roles, publication) + every migration in order
//   2. runs supabase/tests/*.test.sql — each script raises on the first failed assertion
//
// Engines (auto-detected, override with RLS_ENGINE=docker|pglite):
//   docker  — postgres:17-alpine container (closest to Supabase)
//   pglite  — PostgreSQL compiled to WebAssembly, runs in-process (no Docker needed)
//
// Usage: npm run test:rls
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = process.cwd();
const shimDir = join(root, 'supabase/tests/shim');
const migDir = join(root, 'supabase/migrations');
const testDir = join(root, 'supabase/tests');

const scripts = [
  ...readdirSync(shimDir)
    .sort()
    .map((f) => ({ label: `shim ${f}`, path: join(shimDir, f) })),
  ...readdirSync(migDir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((f) => ({ label: `migration ${f}`, path: join(migDir, f) })),
  ...readdirSync(testDir)
    .filter((f) => f.endsWith('.test.sql'))
    .sort()
    .map((f) => ({ label: `test ${f}`, path: join(testDir, f), test: true })),
];

function dockerAvailable() {
  const r = spawnSync('docker', ['info', '--format', '{{.ServerVersion}}'], { encoding: 'utf8' });
  return r.status === 0 && r.stdout.trim().length > 0;
}

async function runPglite() {
  const { PGlite } = await import('@electric-sql/pglite');
  const { pgcrypto } = await import('@electric-sql/pglite/contrib/pgcrypto');
  const db = await PGlite.create({ extensions: { pgcrypto } });
  let passed = 0;
  for (const s of scripts) {
    const notices = [];
    try {
      await db.exec(readFileSync(s.path, 'utf8'), { onNotice: (n) => notices.push(n.message) });
    } catch (err) {
      notices.forEach((n) => console.log('   ' + n));
      console.error(`\n✗ ${s.label}\n   ${err.message}`);
      return false;
    }
    const oks = notices.filter((n) => n.startsWith('ok - '));
    passed += oks.length;
    if (s.test) oks.forEach((n) => console.log('   ' + n));
    console.log(`✓ ${s.label}`);
  }
  console.log(`\n${passed} assertions passed (engine: pglite)`);
  await db.close();
  return true;
}

async function runDocker() {
  const image = process.env.RLS_TEST_IMAGE ?? 'postgres:17-alpine';
  const name = `flowspace-rls-${process.pid}`;
  try {
    execFileSync(
      'docker',
      ['run', '-d', '--rm', '--name', name, '-e', 'POSTGRES_PASSWORD=postgres', image],
      { stdio: 'pipe' },
    );
    for (let i = 0; i < 60; i++) {
      if (spawnSync('docker', ['exec', name, 'pg_isready', '-U', 'postgres']).status === 0) break;
      await new Promise((r) => setTimeout(r, 1000));
    }
    await new Promise((r) => setTimeout(r, 2000)); // init restarts once after first ready
    let passed = 0;
    for (const s of scripts) {
      const res = spawnSync(
        'docker',
        [
          'exec',
          '-i',
          name,
          'psql',
          '-U',
          'postgres',
          '-d',
          'postgres',
          '-v',
          'ON_ERROR_STOP=1',
          '-q',
          '-X',
        ],
        { input: readFileSync(s.path, 'utf8'), encoding: 'utf8' },
      );
      const notices = (res.stderr || '')
        .split('\n')
        .filter((l) => l.includes('NOTICE'))
        .map((l) => l.replace(/^.*NOTICE:\s*/, ''));
      if (res.status !== 0) {
        notices.forEach((n) => console.log('   ' + n));
        console.error(`\n✗ ${s.label}\n${res.stdout}\n${res.stderr}`);
        return false;
      }
      const oks = notices.filter((n) => n.startsWith('ok - '));
      passed += oks.length;
      if (s.test) oks.forEach((n) => console.log('   ' + n));
      console.log(`✓ ${s.label}`);
    }
    console.log(`\n${passed} assertions passed (engine: docker ${image})`);
    return true;
  } finally {
    spawnSync('docker', ['rm', '-f', name]);
  }
}

const engine = process.env.RLS_ENGINE ?? (dockerAvailable() ? 'docker' : 'pglite');
console.log(`Running SQL/RLS tests with ${engine}…\n`);
const ok = engine === 'docker' ? await runDocker() : await runPglite();
console.log(ok ? 'All RLS/SQL tests passed.' : 'RLS/SQL tests FAILED.');
process.exit(ok ? 0 : 1);
