// Runs the e2e suite: mock API, build, preview, then home.mjs, blog.mjs and post.mjs (when it exists).
// Run from web/: node tests/e2e/run.mjs [--no-build]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '../..');
const noBuild = process.argv.includes('--no-build');
const MOCK = `http://localhost:${process.env.MOCK_PORT || 8080}`;
const SITE = 'http://localhost:4321/';
const children = [];
const run = (cmd, args, opts = {}) => {
  const c = spawn(cmd, args, { cwd: webDir, stdio: 'inherit', ...opts });
  children.push(c);
  return c;
};
const killAll = () => children.forEach((c) => { try { c.kill('SIGTERM'); } catch {} });
const waitFor = async (url, ms = 60000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { await fetch(url); return; } catch { await new Promise((r) => setTimeout(r, 300)); }
  }
  throw new Error(`timed out waiting for ${url}`);
};
const exited = (c) => new Promise((res) => c.on('exit', (code) => res(code ?? 1)));

process.on('SIGINT', () => { killAll(); process.exit(130); });
process.on('SIGTERM', () => { killAll(); process.exit(143); });

let code = 1;
try {
  run('node', [path.join(here, 'mock-api.mjs')]);
  if (!noBuild) {
    const b = run('./node_modules/.bin/astro', ['build'], { env: { ...process.env, PUBLIC_API_URL: MOCK } });
    const bc = await exited(b);
    if (bc !== 0) throw new Error(`astro build failed (${bc})`);
  }
  // the server island reads the API at request time, so preview needs the same URL
  run('./node_modules/.bin/astro', ['preview', '--port', '4321'], { env: { ...process.env, PUBLIC_API_URL: MOCK } });
  await Promise.all([waitFor(`${MOCK}/api/tags`), waitFor(SITE)]);
  // every suite runs, even after one fails; the exit code is non-zero if any failed
  code = 0;
  for (const suite of ['home.mjs', 'blog.mjs', 'post.mjs']) {
    if (!existsSync(path.join(here, suite))) continue;
    console.log(`\n=== ${suite} ===`);
    const t = run('node', [path.join(here, suite)], { env: { ...process.env, BASE_URL: SITE, MOCK_URL: MOCK } });
    const c = await exited(t);
    if (c !== 0) { console.error(`${suite} failed (${c})`); code = 1; }
  }
} catch (e) {
  console.error(String(e.message || e));
} finally {
  killAll();
}
process.exit(code);
