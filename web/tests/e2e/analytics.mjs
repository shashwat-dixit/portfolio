// PostHog e2e: consent banner layout at every size, cookieless and consent flows, the owner switch,
// a blocked SDK and the theme event, against BASE_URL. The build must use a fake PUBLIC_POSTHOG_KEY and
// PUBLIC_POSTHOG_HOSTS=localhost. posthog-route.mjs stands in for the Caddy /sd-relay proxy.
// Approach: ~/Work/approach-docs/portfolio-posthog-approach.md
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
import { routePosthog, HUMAN } from './posthog-route.mjs';

const url = process.env.BASE_URL || 'http://localhost:4322/';
const out = process.env.SHOT_DIR || '';
if (out) mkdirSync(out, { recursive: true });
const SIZES = process.env.ONE ? [[390,844]] : [[320,568],[360,740],[375,667],[390,844],[402,874],[430,932],[600,900],[768,1024],[820,1180],[1024,768],[1280,800],[1440,900],[1680,1050],[1920,1080],[2560,1440],[844,390],[932,430]];
const engines = (process.env.ENGINES || 'chromium,webkit').split(',').map((s) => s.trim()).filter(Boolean);
const ENGINE = { chromium, webkit };
const issues = [];
const note = (k, m) => issues.push(`${k} | ${m}`);

const ready = (pg) => pg.waitForFunction(() => window.__sdPosthogReady === true, null, { timeout: 10000 }).then(() => true, () => false);
const bannerShown = (pg) => pg.evaluate(() => !document.querySelector('.consent').hidden);
const linkShown = (pg) => pg.evaluate(() => !document.querySelector('.consent-link').hidden);
const phCookies = async (ctx) => (await ctx.cookies()).filter((c) => c.name.startsWith('ph_')).map((c) => c.name);
const phStorage = (pg) => pg.evaluate(() => [...Object.keys(localStorage), ...Object.keys(sessionStorage)].filter((k) => /^(ph_|__ph)/.test(k)));
const waitEvent = async (events, name, ms = 8000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (events.includes(name)) return true; await new Promise((r) => setTimeout(r, 200)); }
  return false;
};

// The banner must sit inside the viewport and must not cover the hero keys or the floating theme key.
const layout = () => {
  const r = [];
  const b = document.querySelector('.consent').getBoundingClientRect();
  if (b.left < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5 || b.top < 0) r.push(`banner outside the viewport (${Math.round(b.left)},${Math.round(b.top)} ${Math.round(b.width)}x${Math.round(b.height)})`);
  if (document.documentElement.scrollWidth > innerWidth) r.push('page scrolls sideways');
  const hit = (e) => { const k = e.getBoundingClientRect(); return k.width > 0 && k.right > b.left && k.left < b.right && k.bottom > b.top && k.top < b.bottom; };
  for (const e of document.querySelectorAll('.hero .btn')) if (e.getBoundingClientRect().bottom <= innerHeight && hit(e)) r.push(`banner covers hero key "${e.textContent.trim()}"`);
  const mode = document.querySelector('.mode--float');
  if (getComputedStyle(mode).display !== 'none' && hit(mode)) r.push('banner covers the theme key');
  for (const k of document.querySelectorAll('.consent .btn')) if (k.getBoundingClientRect().height < 44) r.push('banner key shorter than 44px');
  return r;
};

const t0 = Date.now();
let launched = 0;
for (const en of engines) {
  let browser;
  try { browser = await ENGINE[en].launch(); } catch (e) { console.log(`SKIPPED ${en}: ${String(e.message).split('\n')[0]}`); continue; }
  launched++;
  const fresh = async (opts = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...HUMAN, ...opts });
    const events = await routePosthog(ctx, opts.route);
    const pg = await ctx.newPage();
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message));
    return { ctx, pg, events, errs };
  };

  // 1. banner layout at every size (Chromium) or the larger subset (other engines), both themes
  const sizes = en === 'chromium' ? SIZES : SIZES.filter(([w]) => [390, 768, 1440].includes(w));
  for (const [w, h] of sizes) {
    for (const pal of ['light', 'dark']) {
      const K = `${en} ${w}x${h} ${pal} layout`;
      const { ctx, pg, errs } = await fresh({ viewport: { width: w, height: h }, hasTouch: w < 1000, isMobile: en === 'chromium' && w < 700 });
      await ctx.addInitScript((p) => localStorage.setItem('theme', p), pal);
      await pg.goto(url);
      if (!(await ready(pg))) { note(K, 'PostHog never loaded'); await ctx.close(); continue; }
      if (w <= 640) {
        // phones: hidden while the hero keys are on screen, shown once they scroll away
        if (await bannerShown(pg)) note(K, 'banner shown over the hero on a phone');
        await pg.evaluate(() => scrollTo({ top: document.querySelector('.hero').offsetHeight, behavior: 'instant' }));
        await pg.waitForTimeout(400);
      }
      if (!(await bannerShown(pg))) note(K, 'banner not shown on a first visit');
      for (const m of await pg.evaluate(layout)) note(K, m);
      if (out) await pg.screenshot({ path: `${out}/${en}-${w}x${h}-${pal}.png` });
      for (const e of errs) note(K, `page error: ${e}`);
      await ctx.close();
    }
  }

  // 2. no answer: cookieless events, nothing stored
  {
    const K = `${en} pending`;
    const { ctx, pg, events, errs } = await fresh();
    await pg.goto(url);
    if (!(await ready(pg))) note(K, 'PostHog never loaded');
    if (!(await bannerShown(pg))) note(K, 'banner hidden');
    if (!(await linkShown(pg))) note(K, 'footer link hidden');
    if (!(await waitEvent(events, '$pageview'))) note(K, 'no $pageview sent');
    const c = await phCookies(ctx); if (c.length) note(K, `cookies set before consent: ${c}`);
    const s = await phStorage(pg); if (s.length) note(K, `storage used before consent: ${s}`);
    for (const e of errs) note(K, `page error: ${e}`);
    await ctx.close();
  }

  // 3. Allow: cookie set, banner gone, stays gone after a reload
  {
    const K = `${en} allow`;
    const { ctx, pg, events, errs } = await fresh();
    await pg.goto(url); await ready(pg);
    await pg.click('[data-consent="allow"]');
    if (await bannerShown(pg)) note(K, 'banner still shown');
    if (!(await waitEvent(events, '$opt_in'))) note(K, 'no $opt_in event');
    if (!(await phCookies(ctx)).length) note(K, 'no ph_ cookie after Allow');
    await pg.reload(); await ready(pg);
    if (await bannerShown(pg)) note(K, 'banner back after reload');
    if ((await pg.evaluate(() => window.__sdPosthog.get_explicit_consent_status())) !== 'granted') note(K, 'consent not kept');
    for (const e of errs) note(K, `page error: ${e}`);
    await ctx.close();
  }

  // 4. No thanks: no cookie, events go on, banner stays gone; the footer link reopens it
  {
    const K = `${en} deny`;
    const { ctx, pg, events, errs } = await fresh();
    await pg.goto(url); await ready(pg);
    await pg.click('[data-consent="deny"]');
    if (await bannerShown(pg)) note(K, 'banner still shown');
    await pg.reload(); await ready(pg);
    if (await bannerShown(pg)) note(K, 'banner back after reload');
    if ((await phCookies(ctx)).length) note(K, 'ph_ cookie set after No thanks');
    events.length = 0;
    await pg.reload(); await ready(pg);
    if (!(await waitEvent(events, '$pageview'))) note(K, 'no cookieless $pageview after No thanks');
    await pg.click('.consent-link');
    if (!(await bannerShown(pg))) note(K, 'footer link did not reopen the banner');
    if (!(await pg.evaluate(() => document.activeElement?.dataset.consent === 'allow'))) note(K, 'focus did not move to the banner');
    await pg.click('[data-consent="allow"]');
    if (!(await phCookies(ctx)).length) note(K, 'Allow after reopening set no cookie');
    for (const e of errs) note(K, `page error: ${e}`);
    await ctx.close();
  }

  // 5. owner switch
  {
    const K = `${en} notrack`;
    const { ctx, pg } = await fresh();
    let relay = 0; ctx.on('request', (r) => { if (r.url().includes('/sd-relay/')) relay++; });
    await pg.goto(url + '?notrack=1'); await pg.waitForTimeout(500);
    relay = 0;
    await pg.goto(url); await pg.waitForTimeout(3000);
    if (relay) note(K, `${relay} PostHog requests with notrack set`);
    if (await bannerShown(pg)) note(K, 'banner shown with notrack set');
    if (await linkShown(pg)) note(K, 'footer link shown with notrack set');
    await pg.goto(url + '?notrack=0');
    if (!(await ready(pg))) note(K, 'PostHog did not come back after notrack=0');
    await ctx.close();
  }

  // 6. ad blocker: the SDK never loads
  {
    const K = `${en} blocked`;
    const { ctx, pg, errs } = await fresh({ route: { block: true } });
    await pg.goto(url); await pg.waitForTimeout(3000);
    if (await bannerShown(pg)) note(K, 'banner shown without PostHog');
    if (await linkShown(pg)) note(K, 'footer link shown without PostHog');
    if (!(await pg.evaluate(() => document.querySelector('.mode') !== null))) note(K, 'page did not render');
    for (const e of errs) note(K, `page error: ${e}`);
    await ctx.close();
  }

  // 7. theme key sends theme_changed
  {
    const K = `${en} theme event`;
    const { ctx, pg, events } = await fresh();
    await pg.goto(url); await ready(pg);
    await pg.click('[data-consent="deny"]');
    await pg.click('.mode--float');
    if (!(await waitEvent(events, 'theme_changed'))) note(K, 'no theme_changed event');
    await ctx.close();
  }
  await browser.close();
}
if (!launched) note('engines', 'no browser engine could launch');

console.log(`\nanalytics e2e: ${((Date.now() - t0) / 1000).toFixed(0)}s`);
if (issues.length) { console.log(issues.join('\n')); process.exit(1); }
console.log('NO ISSUES');
