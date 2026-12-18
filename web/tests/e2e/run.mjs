// Runs the e2e suites: mock API, two builds, two previews, home.mjs and analytics.mjs.
// Run from web/: node tests/e2e/run.mjs [--no-build] [--only=home|analytics]
// - dist (port 4321): PUBLIC_POSTHOG_KEY=off, so home.mjs sees no PostHog requests.
// - dist-analytics (port 4322): a fake key and PUBLIC_POSTHOG_HOSTS=localhost, for analytics.mjs.
// --no-build reuses both dist and dist-analytics. E2E_PORT, E2E_PH_PORT and MOCK_PORT move the servers.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '../..');
const noBuild = process.argv.includes('--no-build');
const MOCK = `http://localhost:${process.env.MOCK_PORT || 8080}`;
const PORT = process.env.E2E_PORT || '4321';
const PORT_PH = process.env.E2E_PH_PORT || '4322';
const SITE = `http://localhost:${PORT}/`;
const SITE_PH = `http://localhost:${PORT_PH}/`;
const only = (process.argv.find((a) => a.startsWith('--only=')) || '').slice(7);
const PH_ENV = { PUBLIC_POSTHOG_KEY: 'phc_e2e_fake', PUBLIC_POSTHOG_HOSTS: 'localhost' };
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
  const builds = [
    { suite: 'home', outDir: 'dist', port: PORT, env: { PUBLIC_POSTHOG_KEY: 'off' } },
    { suite: 'analytics', outDir: 'dist-analytics', port: PORT_PH, env: PH_ENV },
  ].filter((b) => !only || b.suite === only);
  for (const b of builds) {
    if (noBuild) continue;
    const c = run('./node_modules/.bin/astro', ['build', '--outDir', b.outDir], { env: { ...process.env, PUBLIC_API_URL: MOCK, ...b.env } });
    const bc = await exited(c);
    if (bc !== 0) throw new Error(`astro build (${b.outDir}) failed (${bc})`);
  }
  // the server island reads the API at request time, so preview needs the same URL
  for (const b of builds) run('./node_modules/.bin/astro', ['preview', '--port', b.port, '--outDir', b.outDir], { env: { ...process.env, PUBLIC_API_URL: MOCK, ...b.env } });
  await Promise.all([waitFor(`${MOCK}/api/tags`), ...builds.map((b) => waitFor(`http://localhost:${b.port}/`))]);
  code = 0;
  for (const b of builds) {
    const base = b.suite === 'home' ? SITE : SITE_PH;
    const t = run('node', [path.join(here, `${b.suite}.mjs`)], { env: { ...process.env, BASE_URL: base, MOCK_URL: MOCK } });
    code = Math.max(code, await exited(t));
  }
} catch (e) {
  console.error(String(e.message || e));
} finally {
  killAll();
}
process.exit(code);
