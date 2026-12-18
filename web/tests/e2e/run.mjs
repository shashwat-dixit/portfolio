// Run from web/: node tests/e2e/run.mjs [--no-build] [--only=home|blog|post|analytics]
// The home and blog suites use dist. Analytics uses dist-analytics with a fake PostHog key.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const webDir = path.resolve(here, '../..');
const noBuild = process.argv.includes('--no-build');
const MOCK = `http://localhost:${process.env.MOCK_PORT || 8080}`;
const PORT = process.env.E2E_PORT || '4321';
const PORT_PH = process.env.E2E_PH_PORT || '4322';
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
    { suites: ['home', 'blog', 'post'], outDir: 'dist', port: PORT, env: { PUBLIC_POSTHOG_KEY: 'off' } },
    { suites: ['analytics'], outDir: 'dist-analytics', port: PORT_PH, env: PH_ENV },
  ].map((b) => ({ ...b, suites: b.suites.filter((suite) => !only || suite === only) }))
    .filter((b) => b.suites.length);
  if (!builds.length) throw new Error(`Unknown e2e suite: ${only}`);
  for (const b of builds) {
    if (noBuild) continue;
    const c = run('./node_modules/.bin/astro', ['build', '--outDir', b.outDir], { env: { ...process.env, PUBLIC_API_URL: MOCK, ...b.env } });
    const bc = await exited(c);
    if (bc !== 0) throw new Error(`astro build (${b.outDir}) failed (${bc})`);
  }
  // the server island reads the API at request time, so preview needs the same URL
  for (const build of builds) {
    run('./node_modules/.bin/astro', ['preview', '--port', build.port, '--outDir', build.outDir], {
      env: { ...process.env, PUBLIC_API_URL: MOCK, ...build.env },
    });
  }
  await Promise.all([waitFor(`${MOCK}/api/tags`), ...builds.map((b) => waitFor(`http://localhost:${b.port}/`))]);
  code = 0;
  for (const build of builds) {
    for (const suite of build.suites) {
      console.log(`\n=== ${suite} ===`);
      const test = run('node', [path.join(here, `${suite}.mjs`)], {
        env: { ...process.env, BASE_URL: `http://localhost:${build.port}/`, MOCK_URL: MOCK },
      });
      code = Math.max(code, await exited(test));
    }
  }
} catch (e) {
  console.error(String(e.message || e));
} finally {
  killAll();
}
process.exit(code);
