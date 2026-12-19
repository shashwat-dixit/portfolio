// Home page e2e: layout, nav, theme, a11y, the 404 page and the latest-posts server island, against BASE_URL.
// Needs the mock API (MOCK_URL) for the island checks. Run via tests/e2e/run.mjs.
import { chromium, firefox, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';

const url = process.env.BASE_URL || 'http://localhost:4321/';
const mock = process.env.MOCK_URL || `http://localhost:${process.env.MOCK_PORT || 8080}`;
const out = process.env.SHOT_DIR || '';
if (out) mkdirSync(out, { recursive: true });
const SIZES = process.env.ONE ? [[390,844]] : [[320,568],[360,740],[375,667],[390,844],[402,874],[430,932],[600,900],[768,1024],[820,1180],[1024,768],[1280,800],[1440,900],[1680,1050],[1920,1080],[2560,1440],[844,390],[932,430]];
const issues = [];
const note = (k, m) => issues.push(`${k} | ${m}`);
// Chromium covers every size; other engines run a representative subset (phone, tablet, laptop, desktop, landscape phone) unless FULL=1.
const SUBSET = [320, 390, 768, 1024, 1440, 1920, 844];
const sizesFor = (engine) => (engine === 'chromium' || process.env.FULL || process.env.ONE ? SIZES : SIZES.filter(([w]) => SUBSET.includes(w)));
const engines = (process.env.ENGINES || 'chromium,webkit').split(',').map((s) => s.trim()).filter(Boolean);
const ENGINE = { chromium, firefox, webkit };
const t0 = Date.now();

const setMock = (m) => fetch(`${mock}/__mock`, { method: 'POST', body: JSON.stringify({ delayMs: 0, down: false, empty: false, ...m }) });
const settle = (pg) => pg.waitForSelector('#writing .index__row, #writing .posts-empty', { timeout: 10000 }).catch(() => {});
const launch = async (en) => {
  try { return await ENGINE[en].launch(); } catch (e) { console.log(`SKIPPED ${en}: ${String(e.message).split('\n')[0]}`); return null; }
};

const audit = () => {
  const r = [];
  const vw = innerWidth;
  if (document.documentElement.scrollWidth > vw) r.push(`page scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
  const vis = (e) => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  // text clipped by its box, or poking outside the viewport
  for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main li, main dd, main a, main time, main span, footer h2, footer p, footer a')) {
    if (!vis(e) || e.closest('[aria-hidden="true"]')) continue;
    const b = e.getBoundingClientRect();
    if (b.right > vw + 0.5 || b.left < -0.5) r.push(`off-screen: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}" (${Math.round(b.left)}..${Math.round(b.right)})`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible' && !e.matches('.index__line')) r.push(`clipped: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}"`);
  }
  // text that overflows its cell
  for (const cell of document.querySelectorAll('.cell, .stackcell, .fig')) {
    if (!vis(cell)) continue; const cb = cell.getBoundingClientRect();
    for (const t of cell.querySelectorAll('h3, dd, li, p, a')) { if (!vis(t)) continue; const tb = t.getBoundingClientRect(); if (tb.right > cb.right + 1) r.push(`spills out of its box: "${t.textContent.trim().slice(0, 40)}" by ${Math.round(tb.right - cb.right)}px`); }
  }
  // tap targets
  for (const e of document.querySelectorAll('a, button')) {
    if (!vis(e) || e.closest('[inert]')) continue;
    if (e.closest('p') || e.closest('.row__desc')) continue; // inline links in running text
    const b = e.getBoundingClientRect();
    if (b.height < 43.5 || b.width < 24) r.push(`small tap target ${Math.round(b.width)}x${Math.round(b.height)}: "${(e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 30)}"`);
  }
  return [...new Set(r)];
};

// fixed controls over the content column, sampled down the page
const overlap = async (pg) => pg.evaluate(async () => {
  const r = new Set(); const vis = (e) => e && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.5 && !e.closest('[inert]');
  const H = document.documentElement.scrollHeight; document.documentElement.style.scrollBehavior = 'auto';
  for (let y = 0; y < H; y += Math.round(innerHeight * 0.7)) {
    scrollTo({ top: y, behavior: 'instant' }); await new Promise((res) => setTimeout(res, 700));
    const bar = document.querySelector('.topbar'); const bs = getComputedStyle(bar); const solid = bs.backgroundColor !== 'rgba(0, 0, 0, 0)' || bs.backgroundImage !== 'none'; // a glass bar counts: the keys sit on it, not on content
    for (const sel of ['.mode--float', '.totop', '.barmode']) {
      const el = document.querySelector(sel); if (!vis(el)) continue; if ((sel !== '.mode--float') && solid) continue; // sits on a solid bar
      const b = el.getBoundingClientRect();
      for (const t of document.querySelectorAll('main h2, main h3, main p, main li, main dd, main a, main time, footer h2, footer p, footer a, .stackcell, .cell, .index, .rows')) {
        const s = getComputedStyle(t); if (s.display === 'none') continue; const tb = t.getBoundingClientRect();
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
  for (const [w, h] of sizesFor(en)) {
    for (const pal of ['light', 'dark']) {
      const K = `${en} ${w}x${h} ${pal}`;
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 && en !== 'firefox', isMobile: en === 'chromium' && w < 700 });
      await ctx.addInitScript((p) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('theme', p); sessionStorage.setItem('seeded', '1'); } }, pal);
      const pg = await ctx.newPage();
      const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
      const failed = []; pg.on('requestfailed', (r) => failed.push(r.url()));
      await pg.goto(url); await settle(pg); await pg.waitForTimeout(500);
      for (const m of await pg.evaluate(audit)) note(K, m);
      if (pal === 'light') for (const m of await overlap(pg)) note(K, m);
      // avatar
      const av = await pg.$eval('.cell--photo img', (i) => getComputedStyle(i.closest('.cell')).display === 'none' ? 'hidden' : (i.naturalWidth > 0 ? 'ok' : 'broken')).catch(() => 'missing');
      if (av === 'broken' || av === 'missing') note(K, `portrait ${av}`);
      if (pal === 'light') {
        // nav fold / unfold
        await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 400, behavior: 'instant' }); }); await pg.waitForTimeout(700);
        let st = await pg.evaluate(() => ({ f: document.querySelector('.topbar').classList.contains('is-collapsed'), navInert: document.querySelector('.navpill').inert, topInert: document.querySelector('.totop').inert }));
        if (!st.f || !st.navInert || st.topInert) note(K, `nav did not fold on scroll ${JSON.stringify(st)}`);
        await pg.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await pg.waitForTimeout(700);
        st = await pg.evaluate(() => ({ f: document.querySelector('.topbar').classList.contains('is-collapsed'), navInert: document.querySelector('.navpill').inert }));
        if (st.f || st.navInert) note(K, `nav did not unfold at top ${JSON.stringify(st)}`);
        await pg.evaluate(() => { document.documentElement.style.scrollBehavior = ''; });
        // nav links scroll to their section
        for (const id of ['work', 'projects']) {
          await pg.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await pg.waitForTimeout(600);
          await pg.click(`.navpill a[href$="#${id}"]`); await pg.waitForTimeout(2200);
          const top = await pg.evaluate((i) => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
          const barH = await pg.evaluate(() => document.querySelector('.topbar').getBoundingClientRect().bottom);
          if (top < barH - 1 || top > 140) note(K, `#${id} lands at ${top}px (bar ends at ${Math.round(barH)})`);
        }
        // back to top
        await pg.click('.totop__btn'); await pg.waitForTimeout(2500);
        const y = await pg.evaluate(() => scrollY); if (y > 2) note(K, `back-to-top stopped at ${y}`);
        // "Everything I shipped there" links
        for (const [sel, id] of [['.cell--lead .lead__more', 'work-ik'], ['.cell--wide .lead__more', 'work-instahyre']]) {
          await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 0, behavior: 'instant' }); }); await pg.waitForTimeout(500);
          await pg.$eval(sel, (e) => e.scrollIntoView({ block: 'center' })); await pg.waitForTimeout(500);
          await pg.click(sel); await pg.waitForTimeout(800);
          const t = await pg.evaluate((i) => Math.round(document.getElementById(i).getBoundingClientRect().top), id);
          const barH = await pg.evaluate(() => document.querySelector('.topbar').getBoundingClientRect().bottom);
          if (t < barH - 1 || t > 140) note(K, `${sel} lands #${id} at ${t}px (bar ends ${Math.round(barH)})`);
          await pg.evaluate(() => { document.documentElement.style.scrollBehavior = ''; });
        }
        // theme toggle: whichever key is showing
        await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 0, behavior: 'instant' }); }); await pg.waitForTimeout(700); await pg.evaluate(() => { document.documentElement.style.scrollBehavior = ''; });
        const key = await pg.evaluate(() => ['.mode--float', '.mode--nav'].find((s) => { const e = document.querySelector(s); return getComputedStyle(e).display !== 'none' && !e.closest('[inert]'); }));
        if (!key) note(K, 'no theme toggle visible at top ' + JSON.stringify(await pg.evaluate(() => ({ y: scrollY, nav: document.querySelector('.navpill').inert, disp: getComputedStyle(document.querySelector('.mode--nav')).display, folded: document.querySelector('.topbar').className }))));
        else {
          await pg.click(key); await pg.waitForTimeout(1100);
          const s = await pg.evaluate(() => ({ p: document.documentElement.dataset.palette || 'warm', l: document.querySelector('.mode').getAttribute('aria-label'), st: localStorage.getItem('theme') }));
          if (s.p !== 'night' || s.st !== 'dark' || !/light/.test(s.l)) note(K, `theme toggle failed ${JSON.stringify(s)}`);
          await pg.reload(); await pg.waitForTimeout(500);
          if ((await pg.evaluate(() => document.documentElement.dataset.palette)) !== 'night') note(K, 'theme not kept after reload');
          await pg.click(key); await pg.waitForTimeout(1100);
        }
        // the folded bar's theme key (phones/tablets)
        await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 1200, behavior: 'instant' }); }); await pg.waitForTimeout(700);
        const barKey = await pg.evaluate(() => { const e = document.querySelector('.mode--bar'); return getComputedStyle(e).display !== 'none' && +getComputedStyle(e.parentElement).opacity > 0.5; });
        const floatKey = await pg.evaluate(() => getComputedStyle(document.querySelector('.mode--float')).display !== 'none');
        if (!barKey && !floatKey) note(K, 'no theme toggle while scrolled');
        if (barKey) { const before = await pg.evaluate(() => document.documentElement.dataset.palette || 'warm'); await pg.click('.mode--bar'); await pg.waitForTimeout(1100); const after = await pg.evaluate(() => document.documentElement.dataset.palette || 'warm'); if (before === after) note(K, 'bar theme key did nothing'); else { await pg.click('.mode--bar'); await pg.waitForTimeout(1100); } }
        // keyboard: focus never lands on something invisible
        await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 0, behavior: 'instant' }); document.activeElement?.blur(); }); await pg.waitForTimeout(700);
        for (let i = 0; i < 12; i++) {
          await pg.keyboard.press('Tab');
          const f = await pg.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const s = getComputedStyle(e); const b = e.getBoundingClientRect(); let o = 1; for (let n = e; n; n = n.parentElement) o *= +getComputedStyle(n).opacity; return { t: (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 25), hidden: s.display === 'none' || o < 0.5 || b.width === 0 }; });
          if (f && f.hidden) note(K, `keyboard focus lands on hidden "${f.t}"`);
        }
      }
      if (errs.length) note(K, `console errors: ${errs.join(' ; ').slice(0, 200)}`);
      const realFails = failed.filter((u) => !u.startsWith('https://fonts.')); if (realFails.length) note(K, `failed loads: ${realFails.join(', ')}`);
      if (out && (w === 390 || w === 1440)) await pg.screenshot({ path: `${out}/${en}-${w}-${pal}.png`, fullPage: true });
      await ctx.close();
    }
  }
  await browser.close();
  console.log(`${en}: ${((Date.now() - t1) / 1000).toFixed(0)}s`);
}

const first = Object.keys(launched)[0];
if (!first) note('engines', 'no browser engine could launch');
else {
  const browser = await launch(first);
  const nr = (pg) => pg.evaluate(() => ({
    rows: document.querySelectorAll('#writing .index__row').length,
    firstDate: document.querySelector('#writing .index__row .index__date')?.textContent.trim() ?? null,
  }));
  const visible = (pg, sel) => pg.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const c = getComputedStyle(e); const b = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 0 && b.height > 0; }), sel);
  const fresh = async (opts = {}) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts }); return [ctx, await ctx.newPage()]; };

  // static checks
  {
    const pg = await browser.newPage();
    await setMock({}); await pg.goto(url); await settle(pg);
    const bad = await pg.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1))));
    if (bad.length) note('links', `anchors with no target: ${bad.join(', ')}`);
    const ext = await pg.evaluate(() => [...new Set([...document.querySelectorAll('a[href]')].map((a) => a.href).filter((h) => !h.startsWith(location.origin)))]);
    console.log('EXTERNAL', JSON.stringify(ext));
    const ids = await pg.evaluate(() => { const c = {}; document.querySelectorAll('[id]').forEach((e) => c[e.id] = (c[e.id] || 0) + 1); return Object.entries(c).filter(([, n]) => n > 1).map(([k]) => k); });
    if (ids.length) note('html', `duplicate ids: ${ids.join(', ')}`);
    const noAlt = await pg.evaluate(() => [...document.querySelectorAll('img:not([alt])')].length); if (noAlt) note('html', `${noAlt} images without alt`);
    const unnamed = await pg.evaluate(() => [...document.querySelectorAll('a, button')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label'))).length); if (unnamed) note('html', `${unnamed} links/buttons without a name`);
    await pg.close();
  }

  // Nav on the home page: Home is first and is the current page (the nav ink rests on it at the top)
  {
    const pg = await browser.newPage();
    await pg.goto(url); await pg.waitForTimeout(300);
    const nav = await pg.evaluate(() => {
      const home = document.querySelector('.navpill a.navpill__home');
      return { href: home?.getAttribute('href') ?? null, current: home?.getAttribute('aria-current') ?? null, first: document.querySelector('.navpill a') === home, lit: home?.classList.contains('is-lit') ?? false };
    });
    if (nav.href !== '/' || nav.current !== 'page' || !nav.first) note('nav home', `Home link ${JSON.stringify(nav)}`);
    if (!nav.lit) note('nav home', 'the nav ink does not rest on Home at the top of the home page');
    await pg.close();
  }

  // One URL per page: a trailing slash gets a 301 to the slashless URL, with the query.
  // URLs that send HTML or markdown by User-Agent carry Vary on both answers.
  {
    const head = (path, init = {}) => fetch(new URL(path, url), { redirect: 'manual', ...init });
    for (const [from, to] of [['/blog/', '/blog'], ['/blog/tag/go/', '/blog/tag/go'], ['/blog/some-post/?x=1', '/blog/some-post?x=1']]) {
      const r = await head(from);
      const loc = r.headers.get('location') ?? '';
      if (r.status !== 301 || !loc.endsWith(to)) note('trailing slash', `${from}: ${r.status} ${loc}, expected 301 to ${to}`);
    }
    const html = await head('/blog');
    const md = await head('/blog', { headers: { 'User-Agent': 'GPTBot' } });
    if (html.headers.get('vary') !== 'Accept, User-Agent') note('vary', `HTML /blog Vary "${html.headers.get('vary')}"`);
    if (md.headers.get('vary') !== 'Accept, User-Agent' || !/^text\/plain/.test(md.headers.get('content-type') ?? '')) note('vary', `markdown /blog Vary "${md.headers.get('vary')}", type ${md.headers.get('content-type')}`);
    if (!/<https:\/\/shashwatdixit\.com\/blog>; rel="canonical"/.test(md.headers.get('link') ?? '')) note('link', `markdown /blog Link "${md.headers.get('link')}"`);
  }

  // 404 page: an unknown path returns 404 and renders the site's own page (nav, both keys), no console errors
  {
    const pg = await browser.newPage();
    const target = new URL('does-not-exist', url).href;
    // the browser logs the document's own 404 status; any other console error counts
    const errs = []; pg.on('pageerror', (e) => errs.push(e.message)); pg.on('console', (m) => m.type() === 'error' && m.location().url !== target && errs.push(m.text()));
    const res = await pg.goto(target); await pg.waitForTimeout(500);
    if (res.status() !== 404) note('404', `status ${res.status()}, expected 404`);
    const nf = await pg.evaluate(() => ({
      title: document.title,
      code: document.querySelector('.notfound__code')?.textContent.replace(/\s+/g, ' ').trim() ?? null,
      lead: document.querySelector('.notfound .lead')?.textContent.trim() ?? null,
      nav: !!document.querySelector('.navpill'),
      home: document.querySelector('.notfound__keys a.btn--ink')?.getAttribute('href') ?? null,
      homeText: document.querySelector('.notfound__keys a.btn--ink')?.textContent.trim() ?? null,
      blog: [...document.querySelectorAll('.notfound__keys a.btn:not(.btn--ink)')].map((a) => a.getAttribute('href') + ':' + a.textContent.trim()),
      navHome: !!document.querySelector('.navpill__home'),
    }));
    if (!/Page not found/.test(nf.title)) note('404', `title "${nf.title}"`);
    if (!nf.code?.startsWith('404')) note('404', `big code missing: ${nf.code}`);
    if (nf.lead !== 'This page does not exist or has moved.') note('404', `line: ${nf.lead}`);
    if (!nf.nav || !nf.navHome) note('404', `nav missing ${JSON.stringify({ nav: nf.nav, home: nf.navHome })}`);
    if (nf.home !== '/' || nf.homeText !== 'Home') note('404', `Home key: ${nf.home} ${nf.homeText}`);
    if (nf.blog.join() !== '/blog:Blog') note('404', `Blog key: ${nf.blog}`);
    for (const m of await pg.evaluate(audit)) note('404', m);
    if (errs.length) note('404', `console errors: ${errs.join(' ; ').slice(0, 200)}`);
    await pg.close();
  }

  // no JavaScript (island never loads: fallback line, no skeletons)
  {
    const [ctx, p2] = await fresh({ javaScriptEnabled: false });
    await setMock({}); await p2.goto(url); await p2.waitForTimeout(500);
    const nj = await p2.evaluate(() => ({ totop: getComputedStyle(document.querySelector('.totop')).display, mode: getComputedStyle(document.querySelector('.mode--float')).display, nav: getComputedStyle(document.querySelector('.navpill')).opacity }));
    if (nj.totop !== 'none' || nj.mode !== 'none' || nj.nav !== '1') note('no-js', JSON.stringify(nj));
    if (!(await visible(p2, '.posts-fallback__line'))) note('island no-js', '.posts-fallback__line not visible');
    if (await visible(p2, '.skel-row')) note('island no-js', 'skeleton rows visible');
    await ctx.close();
  }

  // reduced motion: theme switch is instant, fold still works
  {
    const [ctx, p3] = await fresh({ reducedMotion: 'reduce' });
    await p3.goto(url); await p3.waitForTimeout(300);
    await p3.click('.mode--float'); await p3.waitForTimeout(50);
    if ((await p3.evaluate(() => document.documentElement.dataset.palette)) !== 'night') note('reduced-motion', 'theme did not switch at once');
    await p3.evaluate(() => scrollTo({ top: 500, behavior: 'instant' })); await p3.waitForTimeout(200);
    if (!(await p3.evaluate(() => document.querySelector('.topbar').classList.contains('is-collapsed')))) note('reduced-motion', 'nav did not fold');
    await ctx.close();
  }

  // latest-posts island against the mock API
  {
    // (a) normal
    await setMock({});
    let [ctx, pg] = await fresh(); await pg.goto(url); await settle(pg);
    let s = await nr(pg);
    if (s.rows !== 6) note('island normal', `expected 6 rows, got ${s.rows}`);
    if (s.firstDate !== 'Jan 2026') note('island normal', `first date "${s.firstDate}", expected "Jan 2026"`);
    if (await visible(pg, '.skel-row')) note('island normal', 'skeleton still visible');
    const titleStyle = (page, selector) => page.$eval(selector, (title) => {
      const { fontSize, fontWeight, lineHeight } = getComputedStyle(title);
      return `${fontSize}/${fontWeight}/${lineHeight}`;
    });
    if (s.rows > 0) {
      const homeStyle = await titleStyle(pg, '#writing .index__title');
      const blog = await ctx.newPage();
      await blog.goto(new URL('/blog', url).href);
      const blogStyle = await titleStyle(blog, '#list .index__title');
      if (homeStyle !== blogStyle) note('island normal', `home title style ${homeStyle} differs from blog ${blogStyle}`);
    }
    await ctx.close();

    // (b) down
    await setMock({ down: true });
    [ctx, pg] = await fresh(); await pg.goto(url); await pg.waitForTimeout(7000);
    if (!(await visible(pg, '#writing .posts-empty'))) note('island down', '#writing .posts-empty not visible after 7s');
    if (await visible(pg, '.skel-row')) note('island down', 'skeleton visible after 7s');
    await ctx.close();

    // (c) slow API (5 s): the 3 s timeout must show the empty line within 4.5 s
    await setMock({ delayMs: 5000 });
    [ctx, pg] = await fresh(); await pg.goto(url);
    await pg.waitForSelector('#writing .posts-empty', { state: 'visible', timeout: 4500 }).catch(() => note('island slow', '.posts-empty not shown within 4.5s'));
    await ctx.close();

    // (d) empty
    await setMock({ empty: true });
    [ctx, pg] = await fresh(); await pg.goto(url); await settle(pg);
    if (!(await visible(pg, '#writing .posts-empty'))) note('island empty', '#writing .posts-empty not visible');
    if ((await nr(pg)).rows) note('island empty', 'rows shown for an empty list');
    await ctx.close();
    await setMock({});
  }
  await browser.close();
}

console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log(issues.length ? issues.join('\n') : 'NO ISSUES');
process.exit(issues.length ? 1 : 0);
