// Blog list e2e: /blog and /blog/tag/{slug} against BASE_URL and the mock API (MOCK_URL).
// Layout audit at every size and theme, then the behaviour of the list: scroll, search, pills, tag pages, errors.
// Run via tests/e2e/run.mjs. FEATURES_ONLY=1 skips the layout audit and runs the behaviour checks only.
import { chromium, firefox, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const base = process.env.BASE_URL || 'http://localhost:4321/';
const mock = process.env.MOCK_URL || `http://localhost:${process.env.MOCK_PORT || 8080}`;
const out = process.env.SHOT_DIR || '';
if (out) mkdirSync(out, { recursive: true });
const BLOG = `${base}blog`;
const TAG_GO = `${base}blog/tag/go`;
const SIZES = process.env.ONE ? [[390,844]] : [[320,568],[360,740],[375,667],[390,844],[402,874],[430,932],[600,900],[768,1024],[820,1180],[1024,768],[1280,800],[1440,900],[1680,1050],[1920,1080],[2560,1440],[844,390],[932,430]];
const issues = [];
const note = (k, m) => issues.push(`${k} | ${m}`);
// Chromium covers every size; other engines run a representative subset unless FULL=1.
const SUBSET = [320, 390, 768, 1024, 1440, 1920, 844];
const sizesFor = (engine) => (engine === 'chromium' || process.env.FULL || process.env.ONE ? SIZES : SIZES.filter(([w]) => SUBSET.includes(w)));
const engines = (process.env.ENGINES || 'chromium,webkit').split(',').map((s) => s.trim()).filter(Boolean);
const ENGINE = { chromium, firefox, webkit };
const t0 = Date.now();

const setMock = (m) => fetch(`${mock}/__mock`, { method: 'POST', body: JSON.stringify({ delayMs: 0, down: false, empty: false, failPagesFrom: 0, failList: false, ...m }) });
const launch = async (en) => {
  try { return await ENGINE[en].launch(); } catch (e) { console.log(`SKIPPED ${en}: ${String(e.message).split('\n')[0]}`); return null; }
};
const ROWS = '#list li:not(.skel) > a.index__row';
const settle = (pg) => pg.waitForSelector(`${ROWS}, .notice:not([hidden])`, { timeout: 10000 }).catch(() => {});
const noSkeleton = (pg, ms = 4000) => pg.waitForFunction(() => !document.querySelector('.skel'), null, { timeout: ms }).catch(() => {});
const bottom = (pg) => pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }); });
const visible = (pg, sel) => pg.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const c = getComputedStyle(e); const b = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 0 && b.height > 0 && !e.closest('[hidden]'); }), sel);
const rowCount = (pg) => pg.locator(ROWS).count();
const titles = (pg) => pg.$$eval(`${ROWS} .index__title`, (els) => els.map((e) => e.textContent.trim()));
const dates = (pg) => pg.$$eval(`${ROWS} time`, (els) => els.map((e) => `${e.textContent.trim()}|${e.getAttribute('datetime')}`));

// Layout audit (same checks as home.mjs; `.index__line` may be clamped on phones)
const audit = () => {
  const r = [];
  const vw = innerWidth;
  if (document.documentElement.scrollWidth > vw) r.push(`page scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
  const vis = (e) => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a, main time, main span, main label, footer h2, footer p, footer a')) {
    if (!vis(e) || e.closest('[aria-hidden="true"]') || e.closest('.visually-hidden')) continue;
    const b = e.getBoundingClientRect();
    if (b.right > vw + 0.5 || b.left < -0.5) r.push(`off-screen: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}" (${Math.round(b.left)}..${Math.round(b.right)})`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && !e.matches('.index__line')) r.push(`clipped: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}"`);
  }
  // text that overflows its row
  for (const row of document.querySelectorAll('.index__row')) {
    if (!vis(row)) continue; const rb = row.getBoundingClientRect();
    for (const t of row.querySelectorAll('.index__title, .index__line, .index__date, .index__len')) { if (!vis(t)) continue; const tb = t.getBoundingClientRect(); if (tb.right > rb.right + 1) r.push(`spills out of its row: "${t.textContent.trim().slice(0, 40)}" by ${Math.round(tb.right - rb.right)}px`); }
  }
  // tap targets
  for (const e of document.querySelectorAll('a, button, input')) {
    if (!vis(e) || e.closest('[inert]') || e.closest('.visually-hidden')) continue;
    const b = e.getBoundingClientRect();
    if (b.height < 43.5 || b.width < 24) r.push(`small tap target ${Math.round(b.width)}x${Math.round(b.height)}: "${(e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 30)}"`);
  }
  // the nav: Home first, Blog marked
  const home = document.querySelector('.navpill a.navpill__home');
  if (!home || home.getAttribute('href') !== '/' || !vis(home)) r.push('nav: Home link missing or hidden');
  const cur = document.querySelector('.navpill a[aria-current="page"]');
  if (!cur || cur.textContent.trim() !== 'Blog') r.push('nav: Blog is not marked aria-current="page"');
  // pills sit on the page, search sits beside the heading from 960px
  if (!document.querySelector('.pills a.pill')) r.push('no pills');
  if (innerWidth > 960) {
    const h = document.querySelector('.blog-head h1').getBoundingClientRect(); const s = document.querySelector('.search__input').getBoundingClientRect();
    if (s.top > h.bottom || s.bottom < h.top) r.push('heading and search are not on one row');
  }
  return [...new Set(r)];
};

// fixed controls over the content column, sampled down the page
const overlap = async (pg) => pg.evaluate(async () => {
  const r = new Set(); const vis = (e) => e && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.5 && !e.closest('[inert]');
  document.documentElement.style.scrollBehavior = 'auto';
  for (let y = 0; y < document.documentElement.scrollHeight; y += Math.round(innerHeight * 0.7)) {
    scrollTo({ top: y, behavior: 'instant' }); await new Promise((res) => setTimeout(res, 450));
    const bar = document.querySelector('.topbar'); const bs = getComputedStyle(bar); const solid = bs.backgroundColor !== 'rgba(0, 0, 0, 0)' || bs.backgroundImage !== 'none';
    for (const sel of ['.mode--float', '.totop', '.barmode']) {
      const el = document.querySelector(sel); if (!vis(el)) continue; if ((sel !== '.mode--float') && solid) continue;
      const b = el.getBoundingClientRect();
      for (const t of document.querySelectorAll('main h1, main p, main li, main a, main time, footer h2, footer p, footer a, .index, .notice')) {
        if (t.closest('.visually-hidden') || getComputedStyle(t).display === 'none') continue; const tb = t.getBoundingClientRect();
        if (tb.bottom < b.top || tb.top > b.bottom || tb.right < b.left || tb.left > b.right) continue;
        r.add(`${sel} covers "${(t.textContent || '').trim().slice(0, 30)}" <${t.className || t.tagName}>`); break;
      }
    }
  }
  scrollTo({ top: 0, behavior: 'instant' }); document.documentElement.style.scrollBehavior = '';
  return [...r].slice(0, 4);
});

await setMock({});
const launched = {};
for (const en of engines) {
  const t1 = Date.now();
  const browser = await launch(en);
  if (!browser) continue;
  launched[en] = true;
  for (const [w, h] of process.env.FEATURES_ONLY ? [] : sizesFor(en)) {
    for (const pal of ['light', 'dark']) {
      for (const [name, target, scrolls] of [['blog', BLOG, true], ['tag', TAG_GO, false]]) {
        const K = `${en} ${name} ${w}x${h} ${pal}`;
        const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 && en !== 'firefox', isMobile: en === 'chromium' && w < 700 });
        await ctx.addInitScript((p) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('theme', p); sessionStorage.setItem('seeded', '1'); } }, pal);
        const pg = await ctx.newPage();
        const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
        const failed = []; pg.on('requestfailed', (r) => failed.push(r.url()));
        await pg.goto(target); await settle(pg); await noSkeleton(pg); await pg.waitForTimeout(400);
        for (const m of await pg.evaluate(audit)) note(K, m);
        if (pal === 'light') for (const m of await overlap(pg)) note(K, m);
        if (scrolls) {
          // every page loaded: the appended rows must lay out like the server rows
          await bottom(pg); await pg.waitForSelector('#end:not([hidden])', { timeout: 5000 }).catch(() => note(K, 'end line not shown after scrolling to the bottom'));
          await pg.waitForTimeout(900); // the nav fold settles
          for (const m of await pg.evaluate(audit)) note(K, `after scroll: ${m}`);
        }
        if (errs.length) note(K, `console errors: ${errs.join(' ; ').slice(0, 200)}`);
        const realFails = failed.filter((u) => !u.startsWith('https://fonts.')); if (realFails.length) note(K, `failed loads: ${realFails.join(', ')}`);
        if (out && (w === 390 || w === 1440)) await pg.screenshot({ path: `${out}/${en}-${name}-${w}-${pal}.png`, fullPage: true });
        await ctx.close();
      }
    }
  }
  await browser.close();
  console.log(`${en}: ${((Date.now() - t1) / 1000).toFixed(0)}s`);
}

const first = Object.keys(launched)[0];
if (!first) note('engines', 'no browser engine could launch');
else {
  const browser = await launch(first);
  // a reader in UTC-5: local-time dates would show a different month for a post dated the 1st
  const fresh = async (opts = {}) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: 'America/New_York', ...opts }); return [ctx, await ctx.newPage()]; };
  const open = async (target, opts) => { const [ctx, pg] = await fresh(opts); const resp = await pg.goto(target); await settle(pg); return [ctx, pg, resp]; };
  const text = (pg, sel) => pg.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);

  // ---------- /blog, API up ----------
  {
    await setMock({});
    const [ctx, pg, resp] = await open(BLOG);
    const K = '/blog';
    if (resp.status() !== 200) note(K, `status ${resp.status()}`);
    if ((await rowCount(pg)) !== 10) note(K, `expected 10 server rows, got ${await rowCount(pg)}`);
    const d = await dates(pg);
    if (d[0] !== 'Jan 2026|2026-01-05') note(K, `first date ${d[0]}, expected "Jan 2026|2026-01-05" (America/New_York reader)`);
    const first = await pg.$eval(ROWS, (e) => ({ href: e.getAttribute('href'), len: e.querySelector('.index__len').textContent, line: e.querySelector('.index__line').textContent.length > 0 }));
    if (first.href !== '/blog/what-300-code-reviews-taught-me' || first.len !== '9 min' || !first.line) note(K, `row shape ${JSON.stringify(first)}`);
    const pills = await pg.$$eval('#pills a', (as) => as.map((a) => `${a.textContent.replace(/\s+/g, ' ').trim()} ${a.getAttribute('href')}`));
    const want = ['All 14 /blog', 'code 6 /blog/tag/code', 'Go 4 /blog/tag/go', 'Payments 3 /blog/tag/payments', 'System Design 3 /blog/tag/system-design', 'CI/CD 1 /blog/tag/ci%2Fcd'];
    if (JSON.stringify(pills) !== JSON.stringify(want)) note(K, `pills ${JSON.stringify(pills)}, expected ${JSON.stringify(want)} (counts from published posts, count desc then name, draft-only "political" absent)`);
    if (await pg.$eval('#pills a[data-tag=""]', (a) => a.getAttribute('aria-current')) !== 'page') note(K, 'All pill is not marked current');
    if ((await pg.title()) !== 'Blog | Shashwat Dixit') note(K, `title "${await pg.title()}"`);
    const og = await pg.$eval('meta[property="og:image"]', (m) => m.content).catch(() => ''); if (!/\/og\/blog\.png\?.*v=2/.test(og)) note(K, `og:image ${og}`);
    const ld = await pg.$eval('script[type="application/ld+json"]', (s) => JSON.parse(s.textContent)).catch(() => null);
    if (ld?.['@graph']?.[0]?.mainEntity?.itemListElement?.length !== 10) note(K, `JSON-LD CollectionPage ${JSON.stringify(ld)?.slice(0, 200)}`);
    const md = await pg.$eval('link[rel="alternate"][title="Markdown"]', (l) => l.href).catch(() => ''); if (!/\/blog\.md$/.test(md)) note(K, `markdown alternate ${md}`);
    if (await visible(pg, '.older-link')) note(K, 'Older posts link visible with JavaScript');
    if (await visible(pg, '.skel')) note(K, 'skeleton visible at page load');
    if (!(await pg.$eval('#status', (e) => e.getAttribute('role') === 'status' && e.classList.contains('visually-hidden')))) note(K, '#status is not a visually hidden role="status" region');
    const ids = await pg.evaluate(() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => c[e.id] = (c[e.id] || 0) + 1); return Object.entries(c).filter(([, n]) => n > 1).map(([k]) => k); });
    if (ids.length) note(K, `duplicate ids: ${ids.join(', ')}`);
    const unnamed = await pg.evaluate(() => [...document.querySelectorAll('a, button')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label'))).length); if (unnamed) note(K, `${unnamed} links/buttons without a name`);
    await ctx.close();
  }

  // ---------- JavaScript off: pills are links, the Older posts link pages through the list ----------
  {
    await setMock({});
    let [ctx, pg] = await open(BLOG, { javaScriptEnabled: false });
    const K = '/blog no-js';
    if ((await rowCount(pg)) !== 10) note(K, `expected 10 rows, got ${await rowCount(pg)}`);
    if (!(await visible(pg, '#pills a'))) note(K, 'pills not visible');
    if (await visible(pg, '.search')) note(K, 'search visible without JavaScript');
    if (await visible(pg, '.skel')) note(K, 'skeleton visible');
    if (!(await visible(pg, '.older-link a'))) note(K, 'Older posts link not visible');
    if ((await pg.$eval('.older-link a', (a) => a.getAttribute('href')).catch(() => '')) !== '?page=2') note(K, 'Older posts link is not ?page=2');
    await pg.click('.older-link a'); await settle(pg);
    if (!/\/blog\?page=2$/.test(pg.url())) note(K, `Older posts went to ${pg.url()}`);
    if ((await rowCount(pg)) !== 4) note(K, `page 2: expected 4 rows, got ${await rowCount(pg)}`);
    if ((await dates(pg))[0] !== 'Jan 2025|2025-01-26') note(K, `page 2 first date ${(await dates(pg))[0]}`);
    if (await visible(pg, '.older-link')) note(K, 'Older posts link on the last page');
    if (!(await visible(pg, '#end'))) note(K, '"That is every post." missing on the last page');
    await ctx.close();
    for (const bad of ['abc', '0', '-3']) {
      [ctx, pg] = await open(`${BLOG}?page=${bad}`, { javaScriptEnabled: false });
      if ((await rowCount(pg)) !== 10) note(K, `?page=${bad}: expected page 1 (10 rows), got ${await rowCount(pg)}`);
      await ctx.close();
    }
    // a no-JS pill is a link to the tag page
    [ctx, pg] = await open(BLOG, { javaScriptEnabled: false });
    await pg.click('#pills a[data-tag="go"]'); await settle(pg);
    if (!/\/blog\/tag\/go$/.test(pg.url()) || (await rowCount(pg)) !== 4) note(K, `pill press went to ${pg.url()} with ${await rowCount(pg)} rows`);
    await ctx.close();
  }

  // ---------- old /blog?tag= links ----------
  {
    await setMock({});
    const res = await fetch(`${BLOG}?tag=System%20Design`, { redirect: 'manual' });
    const loc = res.headers.get('location') || '';
    if (res.status !== 301 || !/\/blog\/tag\/system-design$/.test(loc)) note('/blog?tag=', `System Design: status ${res.status}, location "${loc}"`);
    const res2 = await fetch(`${BLOG}?tag=CI%2FCD`, { redirect: 'manual' });
    if (res2.status !== 301 || !/\/blog\/tag\/ci%2Fcd$/.test(res2.headers.get('location') || '')) note('/blog?tag=', `CI/CD: status ${res2.status}, location "${res2.headers.get('location')}"`);
    const [ctx, pg] = await open(`${BLOG}?tag=political`);
    if (!/\/blog\/tag\/political$/.test(pg.url())) note('/blog?tag=political', `ended at ${pg.url()}`);
    if ((await text(pg, '.notice__text')) !== 'No posts tagged “political”.') note('/blog?tag=political', `line "${await text(pg, '.notice__text')}"`);
    if ((await pg.$eval('.notice a', (a) => a.getAttribute('href')).catch(() => '')) !== '/blog') note('/blog?tag=political', 'no link to all posts');
    if (await pg.$('#list')) note('/blog?tag=political', 'an empty list is rendered');
    await ctx.close();
  }

  // ---------- API errors on the server ----------
  {
    for (const [mode, label] of [[{ down: true }, 'API down'], [{ failList: true }, 'list endpoint down']]) {
      await setMock(mode);
      for (const target of [BLOG, TAG_GO]) {
        const K = `${target.replace(base, '/')} ${label}`;
        const [ctx, pg, resp] = await open(target);
        if (resp.status() !== 503) note(K, `status ${resp.status()}, expected 503`);
        if ((await text(pg, '.notice__text')) !== 'The blog is unavailable') note(K, `block text "${await text(pg, '.notice__text')}"`);
        if ((await pg.$eval('.notice a', (a) => a.getAttribute('href')).catch(() => '')) !== '/') note(K, 'no link home');
        if (await pg.$('#list') || (await visible(pg, '.pills'))) note(K, 'list or pills rendered in the unavailable block');
        await ctx.close();
      }
    }
    // getAllPosts slower than the 3 s cap: no pills, the list still renders
    await setMock({ delayMs: 3600 });
    const t = Date.now();
    const [ctx, pg] = await open(BLOG);
    if ((await rowCount(pg)) !== 10) note('/blog slow pills', `expected 10 rows, got ${await rowCount(pg)}`);
    if (await pg.$('#pills')) note('/blog slow pills', 'pills rendered although getAllPosts exceeded 3 s');
    if (await visible(pg, '.notice')) note('/blog slow pills', 'a notice is visible');
    if (Date.now() - t > 6500) note('/blog slow pills', `page took ${Date.now() - t} ms`);
    await ctx.close();
    await setMock({});
    // empty blog
    await setMock({ empty: true });
    const [c2, p2, r2] = await open(BLOG);
    if (r2.status() !== 200 || (await text(p2, '.notice__text')) !== 'No posts yet.') note('/blog empty', `status ${r2.status()}, line "${await text(p2, '.notice__text')}"`);
    await c2.close();
    await setMock({});
  }

  // ---------- infinite scroll ----------
  {
    await setMock({});
    let [ctx, pg] = await open(BLOG);
    const K = 'scroll';
    const reqs = []; pg.on('request', (r) => /\/api\/posts\?/.test(r.url()) && reqs.push(r.url()));
    await setMock({ delayMs: 1200 });
    await bottom(pg);
    await pg.waitForFunction(() => document.querySelectorAll('.skel').length === 3, null, { timeout: 3000 }).catch(() => note(K, 'no 3 skeleton rows while the next page loads'));
    if ((await pg.locator('.skel').count()) === 3 && !(await pg.$eval('.skel .index__row', (e) => getComputedStyle(e).display === 'grid'))) note(K, 'skeleton rows are not laid out like rows');
    await setMock({});
    await pg.waitForSelector('#end:not([hidden])', { timeout: 6000 }).catch(() => note(K, '"That is every post." not shown'));
    if ((await rowCount(pg)) !== 14) note(K, `expected 14 rows after scroll, got ${await rowCount(pg)}`);
    if (await pg.locator('.skel').count()) note(K, 'skeleton rows left after the page arrived');
    const hrefs = await pg.$$eval(ROWS, (as) => as.map((a) => a.getAttribute('href')));
    if (new Set(hrefs).size !== hrefs.length) note(K, 'duplicate rows');
    const d = await dates(pg);
    // 2024-12-01 is Nov 30 for a reader in UTC-5: the row must show the UTC date
    if (!d.includes('Dec 2024|2024-12-01') || d[10] !== 'Jan 2025|2025-01-26') note(K, `appended dates ${JSON.stringify(d.slice(10))} (UTC expected)`);
    if (reqs.some((u) => /tag=/.test(u))) note(K, '/blog scroll sent a tag');
    const n = reqs.length;
    await pg.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await bottom(pg); await pg.waitForTimeout(800);
    if (reqs.length !== n) note(K, `fetched again after the last page: ${reqs.slice(n).join(', ')}`);
    if ((await pg.locator('#loaderror:not([hidden])').count())) note(K, 'load error shown on success');
    await ctx.close();

    // a failed page: message, Try again, retry works
    await setMock({ failPagesFrom: 2 });
    [ctx, pg] = await open(BLOG);
    await bottom(pg);
    await pg.waitForSelector('#loaderror:not([hidden])', { timeout: 6000 }).catch(() => note(K, '"Couldn’t load more posts" not shown'));
    if ((await text(pg, '#loaderror .notice__text')) !== 'Couldn’t load more posts') note(K, `error text "${await text(pg, '#loaderror .notice__text')}"`);
    if ((await text(pg, '#retry')) !== 'Try again') note(K, 'no Try again key');
    if ((await pg.locator('.skel').count()) || (await rowCount(pg)) !== 10) note(K, 'skeletons left or rows lost after a failed load');
    if (await visible(pg, '#end')) note(K, 'end line shown after a failed load');
    await setMock({});
    await pg.click('#retry');
    await pg.waitForSelector('#end:not([hidden])', { timeout: 6000 }).catch(() => note(K, 'retry did not load the page'));
    if ((await rowCount(pg)) !== 14 || (await visible(pg, '#loaderror'))) note(K, `after retry: ${await rowCount(pg)} rows`);
    await ctx.close();
  }

  // ---------- search ----------
  {
    await setMock({});
    let [ctx, pg] = await open(BLOG);
    let t;
    const K = 'search';
    const full = []; pg.on('request', (r) => /limit=100/.test(r.url()) && full.push(r.url()));
    await pg.click('#q'); await pg.keyboard.type('Decomposng', { delay: 20 }); // a typo for "Decomposing"
    await pg.waitForFunction(() => document.querySelectorAll('#list li').length < 10, null, { timeout: 5000 }).catch(() => {});
    t = await titles(pg);
    if (!t.includes('Decomposing A Django Monolith')) note(K, `typo "Decomposng" did not find the post: ${JSON.stringify(t)}`);
    if (await visible(pg, '#sentinel')) note(K, 'sentinel active while a search is on');
    if (!(await pg.$eval('#status', (e) => /\d+ posts?/.test(e.textContent)))) note(K, 'result count not announced in #status');
    if (await pg.locator('.skel').count()) note(K, 'skeleton rows after the list arrived');
    await pg.fill('#q', 'go'); await pg.waitForTimeout(150);
    if (full.length !== 1) note(K, `full list fetched ${full.length} times, expected once`);
    // no match, then Clear
    await pg.fill('#q', 'zzzzqqqq'); await pg.waitForTimeout(150);
    if (!/^No posts match “zzzzqqqq”\.$/.test((await text(pg, '#notice .notice__text')) || '')) note(K, `no-match line "${await text(pg, '#notice .notice__text')}"`);
    if (await visible(pg, '#list')) note(K, 'the list is visible next to the no-match line');
    await pg.click('#notice [data-act="clear"]');
    if ((await rowCount(pg)) !== 10 || (await pg.inputValue('#q')) !== '' || (await visible(pg, '#notice'))) note(K, `Clear did not restore the list (${await rowCount(pg)} rows)`);
    // scroll while a filter is on: the sentinel is paused
    const pages = []; pg.on('request', (r) => /page=2/.test(r.url()) && pages.push(r.url()));
    await pg.fill('#q', 'django'); await pg.waitForTimeout(200); await bottom(pg); await pg.waitForTimeout(800);
    if (pages.length) note(K, `a page was fetched during a search: ${pages[0]}`);
    // clear by emptying the box: the list is as it was, scroll continues
    await pg.fill('#q', ''); await pg.waitForTimeout(150);
    if ((await rowCount(pg)) !== 10) note(K, `emptying the box left ${await rowCount(pg)} rows`);
    await bottom(pg); await pg.waitForSelector('#end:not([hidden])', { timeout: 5000 }).catch(() => note(K, 'scroll did not continue after the search'));
    await ctx.close();

    // typing before the list arrives: skeleton rows, then results
    await setMock({ delayMs: 1500 });
    [ctx, pg] = await open(BLOG);
    await pg.click('#q'); await pg.keyboard.type('django');
    await pg.waitForFunction(() => document.querySelectorAll('.skel').length === 3 && !document.querySelector('#list li:not(.skel)'), null, { timeout: 1200 }).catch(() => note(K, 'no skeleton rows while the list loads'));
    await pg.waitForFunction(() => !document.querySelector('.skel'), null, { timeout: 6000 }).catch(() => note(K, 'skeleton rows never left'));
    t = await titles(pg);
    if (t.length < 2 || !t.every((x) => /django/i.test(x))) note(K, `results after the wait: ${JSON.stringify(t)}`);
    await ctx.close();
    await setMock({});

    // search on a tag page stays inside the tag, and the full fetch carries the tag
    [ctx, pg] = await open(TAG_GO);
    const tagReqs = []; pg.on('request', (r) => /limit=100/.test(r.url()) && tagReqs.push(r.url()));
    await pg.click('#q'); await pg.fill('#q', 'Reconciling refunds'); // a Payments post
    await pg.waitForSelector('#notice:not([hidden])', { timeout: 5000 }).catch(() => note(K, 'tag page: no no-match line for a post outside the tag'));
    await pg.fill('#q', 'rate limiter'); await pg.waitForTimeout(200);
    t = await titles(pg);
    if (t.length !== 1 || !/rate limiter/.test(t[0])) note(K, `tag page search "rate limiter": ${JSON.stringify(t)}`);
    if (tagReqs.length !== 1 || !/tag=go/.test(tagReqs[0])) note(K, `tag page full fetch: ${JSON.stringify(tagReqs)}`);
    await ctx.close();
  }

  // ---------- search unavailable ----------
  {
    await setMock({});
    let [ctx, pg] = await open(BLOG);
    let t;
    const K = 'search failure';
    await setMock({ down: true });
    await pg.click('#q');
    await pg.waitForSelector('#notice:not([hidden])', { timeout: 6000 }).catch(() => note(K, 'no "Search is unavailable" line'));
    if ((await text(pg, '#notice .notice__text')) !== 'Search is unavailable' || (await text(pg, '#notice button')) !== 'Try again') note(K, `notice "${await text(pg, '#notice')}"`);
    if (!(await visible(pg, '#pills a')) || (await pg.locator('#pills a').count()) !== 6) note(K, 'pills hidden after the search failed (D11: they stay)');
    if ((await rowCount(pg)) !== 10) note(K, 'the paged list changed');
    // a pill is still a link: it navigates to the tag page
    await setMock({});
    await pg.click('#pills a[data-tag="go"]'); await settle(pg);
    if (!/\/blog\/tag\/go$/.test(pg.url()) || (await rowCount(pg)) !== 4) note(K, `pill after a failure went to ${pg.url()} (${await rowCount(pg)} rows)`);
    await ctx.close();
    // Try again
    await setMock({});
    [ctx, pg] = await open(BLOG);
    await setMock({ down: true }); await pg.click('#q');
    await pg.waitForSelector('#notice:not([hidden])', { timeout: 6000 }).catch(() => {});
    await setMock({});
    await pg.click('#notice [data-act="retry-search"]');
    await pg.waitForFunction(() => document.querySelector('#notice').hidden, null, { timeout: 4000 }).catch(() => note(K, 'notice still shown after Try again'));
    await pg.keyboard.type('celery'); await pg.waitForTimeout(500);
    t = await titles(pg);
    if (!t.length || !/Celery/.test(t[0])) note(K, `after Try again, "celery" should list the Celery post first: ${JSON.stringify(t)}`); // fuzzy search may add weaker matches below it
    await ctx.close();
  }

  // ---------- pills filter in place on /blog ----------
  {
    await setMock({});
    const [ctx, pg] = await open(BLOG);
    const K = 'pill filter';
    const reqs = []; pg.on('request', (r) => /\/api\/posts\?/.test(r.url()) && reqs.push(r.url()));
    await pg.click('#pills a[data-tag="go"]');
    await pg.waitForFunction(() => document.querySelectorAll('#list li').length === 4, null, { timeout: 5000 }).catch(() => note(K, 'Go filter did not show 4 rows'));
    if (new URL(pg.url()).pathname !== '/blog' || new URL(pg.url()).search !== '') note(K, `URL changed to ${pg.url()}`);
    const cur = await pg.$$eval('#pills a[aria-current]', (as) => as.map((a) => a.dataset.tag));
    if (JSON.stringify(cur) !== '["go"]') note(K, `current pills ${JSON.stringify(cur)}`);
    if ((await titles(pg)).some((x) => /Django|Celery/.test(x))) note(K, 'a "code" post shows in the Go filter');
    if (!(await pg.$eval('#status', (e) => e.textContent === '4 posts'))) note(K, `#status "${await text(pg, '#status')}"`);
    await bottom(pg); await pg.waitForTimeout(700);
    if (reqs.some((u) => /page=2/.test(u))) note(K, 'a page was fetched while a pill filter was on');
    // search inside the pill filter
    await pg.fill('#q', 'retry'); await pg.waitForTimeout(150);
    if ((await titles(pg)).length !== 1) note(K, `Go + "retry": ${JSON.stringify(await titles(pg))}`);
    await pg.fill('#q', ''); await pg.waitForTimeout(100);
    // another pill replaces it
    await pg.click('#pills a[data-tag="payments"]'); await pg.waitForTimeout(200);
    if ((await rowCount(pg)) !== 3) note(K, `Payments filter: ${await rowCount(pg)} rows`);
    // the active pill clears
    await pg.click('#pills a[data-tag="payments"]'); await pg.waitForTimeout(200);
    if ((await rowCount(pg)) !== 10 || (await pg.locator('#pills a[aria-current]').count()) !== 1) note(K, `active pill did not clear (${await rowCount(pg)} rows)`);
    // All clears; the pages already loaded come back
    await bottom(pg); await pg.waitForSelector('#end:not([hidden])', { timeout: 5000 }).catch(() => {});
    await pg.click('#pills a[data-tag="system-design"]'); await pg.waitForTimeout(200);
    if ((await rowCount(pg)) !== 3) note(K, `System Design filter: ${await rowCount(pg)} rows`);
    await pg.click('#pills a[data-tag=""]'); await pg.waitForTimeout(200);
    if ((await rowCount(pg)) !== 14 || !(await visible(pg, '#end'))) note(K, `All did not restore the loaded pages (${await rowCount(pg)} rows)`);
    if (new URL(pg.url()).pathname !== '/blog') note(K, `URL ended at ${pg.url()}`);
    // a filter that is waiting for the list: skeletons
    await ctx.close();
    await setMock({ delayMs: 1500 });
    const [c2, p2] = await open(BLOG);
    await p2.click('#pills a[data-tag="go"]');
    await p2.waitForFunction(() => document.querySelectorAll('.skel').length === 3, null, { timeout: 1200 }).catch(() => note(K, 'no skeleton rows while a pill filter waits for the list'));
    await p2.waitForFunction(() => document.querySelectorAll('#list li:not(.skel)').length === 4, null, { timeout: 6000 }).catch(() => note(K, 'pill filter never showed its rows'));
    await c2.close();
    await setMock({});
  }

  // ---------- tag pages ----------
  {
    await setMock({});
    let [ctx, pg, resp] = await open(TAG_GO);
    const K = '/blog/tag/go';
    if (resp.status() !== 200) note(K, `status ${resp.status()}`);
    if ((await rowCount(pg)) !== 4) note(K, `expected 4 rows, got ${await rowCount(pg)}`);
    if ((await pg.title()) !== 'Posts tagged Go | Shashwat Dixit') note(K, `title "${await pg.title()}"`);
    const cur = await pg.$$eval('#pills a[aria-current="page"]', (as) => as.map((a) => a.dataset.tag));
    if (JSON.stringify(cur) !== '["go"]') note(K, `current pills ${JSON.stringify(cur)}`);
    if ((await pg.$eval('#list', (l) => l.dataset.tag)) !== 'go') note(K, 'list has no data-tag');
    if (!(await pg.$eval('#list', (l) => l.dataset.api && l.dataset.page === '1' && l.dataset.totalPages === '1' && l.dataset.limit === '10'))) note(K, 'list data attributes missing');
    if ((await titles(pg)).some((x) => /Django/.test(x))) note(K, 'a post from another tag is listed');
    const og = await pg.$eval('meta[property="og:image"]', (m) => m.content); if (!/\/og\/blog\.png\?title=Posts\+tagged\+Go/.test(og)) note(K, `og:image ${og}`);
    // another pill navigates
    await pg.click('#pills a[data-tag="payments"]'); await settle(pg);
    if (!/\/blog\/tag\/payments$/.test(pg.url()) || (await rowCount(pg)) !== 3) note(K, `another pill went to ${pg.url()} (${await rowCount(pg)} rows)`);
    // All navigates to /blog
    await pg.click('#pills a[data-tag=""]'); await settle(pg);
    if (new URL(pg.url()).pathname !== '/blog' || (await rowCount(pg)) !== 10) note(K, `All went to ${pg.url()}`);
    await ctx.close();

    // the display name comes from the pill; "CI/CD" has an encoded href that works
    [ctx, pg] = await open(TAG_GO);
    await pg.click('#pills a[data-tag="ci/cd"]'); await settle(pg);
    if (!/\/blog\/tag\/ci%2Fcd$/.test(pg.url())) note('CI/CD', `url ${pg.url()}`);
    if ((await pg.title()) !== 'Posts tagged CI/CD | Shashwat Dixit' || (await rowCount(pg)) !== 1) note('CI/CD', `title "${await pg.title()}", ${await rowCount(pg)} rows`);
    if ((await pg.$$eval('#pills a[aria-current="page"]', (as) => as.length)) !== 1) note('CI/CD', 'pill not marked current');
    await ctx.close();
    [ctx, pg] = await open(`${base}blog/tag/System%20Design`);
    if ((await pg.title()) !== 'Posts tagged System Design | Shashwat Dixit' || (await rowCount(pg)) !== 3) note('tag by name', `title "${await pg.title()}", ${await rowCount(pg)} rows`);
    await ctx.close();

    // no posts: one line and a link to all posts; the heading and pills stay
    [ctx, pg, resp] = await open(`${base}blog/tag/nothing-here`);
    if (resp.status() !== 200 || (await text(pg, '.notice__text')) !== 'No posts tagged “nothing-here”.') note('empty tag', `status ${resp.status()}, line "${await text(pg, '.notice__text')}"`);
    if ((await pg.$eval('.notice a', (a) => a.getAttribute('href'))) !== '/blog' || (await text(pg, '.notice a')) !== 'All posts') note('empty tag', 'no link to all posts');
    if (await visible(pg, '.search') || (await pg.$('#list'))) note('empty tag', 'search or list rendered for an empty tag');
    if ((await pg.title()) !== 'Posts tagged nothing-here | Shashwat Dixit') note('empty tag', `title "${await pg.title()}"`);
    await ctx.close();

    // more pages than the server rendered: the list is told it has a second page, as soon as it is parsed
    [ctx, pg] = await fresh();
    await pg.addInitScript(() => {
      new MutationObserver((_, obs) => { const l = document.querySelector('#list'); if (l) { l.dataset.totalPages = '2'; obs.disconnect(); } }).observe(document, { childList: true, subtree: true });
    });
    const sent = pg.waitForRequest((r) => /\/api\/posts\?/.test(r.url()), { timeout: 6000 }).catch(() => null);
    await pg.goto(TAG_GO);
    const req = await sent;
    if (!req) note('tag scroll', 'no scroll request on a tag page with a second page');
    else if (!/page=2/.test(req.url()) || !/tag=go/.test(req.url()) || !/limit=10/.test(req.url())) note('tag scroll', `request ${req.url()} should carry page=2, limit=10 and tag=go`);
    await pg.waitForSelector('#end:not([hidden])', { timeout: 5000 }).catch(() => note('tag scroll', '"That is every post." not shown'));
    await ctx.close();
  }

  await setMock({});
  await browser.close();
}

console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log(issues.length ? issues.join('\n') : 'NO ISSUES');
process.exit(issues.length ? 1 : 0);
