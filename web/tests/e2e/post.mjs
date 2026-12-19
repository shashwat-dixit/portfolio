// Blog post page e2e: layout at every size, contents list, previous/next, resume, reading bar, share, errors,
// against BASE_URL and the mock API (MOCK_URL). Run via tests/e2e/run.mjs, or by hand:
//   BASE_URL=http://localhost:4321/ MOCK_URL=http://localhost:8080 node tests/e2e/post.mjs
// The mock contract (tests/e2e/mock-api.mjs): 14 published posts, GET /api/posts and /api/posts/:slug,
// slug "no-headings-post" has no h2/h3, POST /__mock switches delayMs, down, empty, failPagesFrom and failList.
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

const setMock = (m) => fetch(`${mock}/__mock`, { method: 'POST', body: JSON.stringify({ delayMs: 0, down: false, empty: false, failPagesFrom: 0, failList: false, ...m }) });
const launch = async (en) => {
  try { return await ENGINE[en].launch(); } catch (e) { console.log(`SKIPPED ${en}: ${String(e.message).split('\n')[0]}`); return null; }
};
const postUrl = (slug, suffix = '') => new URL(`blog/${encodeURIComponent(slug)}${suffix}`, url).href;
const settle = async (pg) => { await pg.waitForSelector('article.post', { timeout: 10000 }).catch(() => {}); await pg.waitForTimeout(500); };

// ---- the posts, from the mock itself, so the expectations follow its data ----
const list = [];
for (let page = 1, more = true; more; page++) {
  const r = await (await fetch(`${mock}/api/posts?limit=100&page=${page}`)).json();
  list.push(...r.posts); more = page < r.pagination.totalPages;
}
if (list.length < 5) { console.log(`mock has only ${list.length} posts`); process.exit(1); }
const NOHEAD = 'no-headings-post';
const FIRST = list[0];                 // newest: no Next
const LAST = list[list.length - 1];    // oldest: no Previous
const MAIN = list.find((p, i) => i > 0 && i < list.length - 1 && p.slug !== NOHEAD && p.tags.length > 1 && list[i - 1].slug !== NOHEAD && list[i + 1].slug !== NOHEAD)
  ?? list.find((p, i) => i > 0 && i < list.length - 1 && p.slug !== NOHEAD);
const MAIN_AT = list.indexOf(MAIN);
const MY = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthYear = (iso) => MY.format(new Date(iso));
const day = (iso) => { const d = new Date(iso); return `${d.getUTCDate()} ${new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(d)} ${d.getUTCFullYear()}`; };
const tagSlug = (name) => encodeURIComponent(name.trim().replaceAll(' ', '-').toLowerCase());
const CANON = (slug) => `https://shashwatdixit.com/blog/${slug}`;
const TOC_TEXTS = ['What I Wish I’d Known on Day 1', '2. Small revisions > large revisions', 'Work'];

// ---- audit: same checks as home.mjs, with the scroll boxes of a post (code, table) left to their own check ----
const audit = () => {
  const r = [];
  const vw = innerWidth;
  if (document.documentElement.scrollWidth > vw) r.push(`page scrolls sideways by ${document.documentElement.scrollWidth - vw}px`);
  const vis = (e) => { const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden' || +s.opacity === 0) return false; const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0; };
  const inBox = (e) => e.closest('pre, .prose .tablewrap, .visually-hidden, summary');
  for (const e of document.querySelectorAll('main h1, main h2, main h3, main p, main li, main dd, main a, main time, main span, footer h2, footer p, footer a')) {
    if (!vis(e) || e.closest('[aria-hidden="true"]') || inBox(e)) continue;
    const b = e.getBoundingClientRect();
    if (b.right > vw + 0.5 || b.left < -0.5) r.push(`off-screen: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}" (${Math.round(b.left)}..${Math.round(b.right)})`);
    if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible') r.push(`clipped: <${e.tagName.toLowerCase()} class="${e.className}"> "${e.textContent.trim().slice(0, 40)}"`);
  }
  for (const cell of document.querySelectorAll('.cell, .stackcell, .fig')) {
    if (!vis(cell)) continue; const cb = cell.getBoundingClientRect();
    for (const t of cell.querySelectorAll('h3, dd, li, p, a, span')) { if (!vis(t)) continue; const tb = t.getBoundingClientRect(); if (tb.right > cb.right + 1) r.push(`spills out of its box: "${t.textContent.trim().slice(0, 40)}" by ${Math.round(tb.right - cb.right)}px`); }
  }
  for (const e of document.querySelectorAll('a, button, summary')) {
    if (!vis(e) || e.closest('[inert]')) continue;
    if (e.closest('p') || e.closest('.prose')) continue; // inline links in running text
    const b = e.getBoundingClientRect();
    if (e.matches('summary') && getComputedStyle(e).pointerEvents === 'none') continue; // the contents label is for screen readers on wide screens
    if (b.height < 43.5 || b.width < 24) r.push(`small tap target ${Math.round(b.width)}x${Math.round(b.height)}: "${(e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 30)}"`);
  }
  // scroll boxes: inside the column, never wider than the window
  for (const e of document.querySelectorAll('.prose pre, .prose .tablewrap')) {
    const b = e.getBoundingClientRect();
    if (b.right > vw + 0.5 || b.left < -0.5) r.push(`<${e.tagName.toLowerCase()}> box leaves the window (${Math.round(b.left)}..${Math.round(b.right)})`);
    const p = document.querySelector('.prose').getBoundingClientRect();
    if (b.right > p.right + 1) r.push(`<${e.tagName.toLowerCase()}> box wider than the prose column by ${Math.round(b.right - p.right)}px`);
  }
  for (const i of document.querySelectorAll('.prose img')) {
    const b = i.getBoundingClientRect(); const p = document.querySelector('.prose').getBoundingClientRect();
    if (!i.complete || i.naturalWidth === 0) r.push('prose image did not load');
    if (b.right > p.right + 1) r.push(`prose image wider than the column by ${Math.round(b.right - p.right)}px`);
  }
  return [...new Set(r)];
};

// fixed controls over the content column, sampled down the page
const overlap = async (pg) => pg.evaluate(async () => {
  const r = new Set(); const vis = (e) => e && getComputedStyle(e).display !== 'none' && +getComputedStyle(e).opacity > 0.5 && !e.closest('[inert]');
  const H = document.documentElement.scrollHeight; document.documentElement.style.scrollBehavior = 'auto';
  for (let y = 0; y < H; y += Math.round(innerHeight * 0.7)) {
    scrollTo({ top: y, behavior: 'instant' }); await new Promise((res) => setTimeout(res, 700));
    const bar = document.querySelector('.topbar'); const bs = getComputedStyle(bar); const solid = bs.backgroundColor !== 'rgba(0, 0, 0, 0)' || bs.backgroundImage !== 'none';
    for (const sel of ['.mode--float', '.totop', '.barmode']) {
      const el = document.querySelector(sel); if (!vis(el)) continue; if ((sel !== '.mode--float') && solid) continue;
      const b = el.getBoundingClientRect();
      for (const t of document.querySelectorAll('main h1, main h2, main h3, main p, main li, main dd, main a, main time, footer h2, footer p, footer a, .cell, .prose pre, .prose .tablewrap')) {
        const s = getComputedStyle(t); if (s.display === 'none') continue; const tb = t.getBoundingClientRect();
        if (tb.bottom < b.top || tb.top > b.bottom || tb.right < b.left || tb.left > b.right) continue;
        r.add(`${sel} covers "${(t.textContent || '').trim().slice(0, 30)}" <${t.className || t.tagName}>`); break;
      }
    }
  }
  scrollTo({ top: 0, behavior: 'instant' }); document.documentElement.style.scrollBehavior = '';
  return [...r].slice(0, 4);
});

// per-size layout facts for the post page
const layout = () => {
  const q = (s) => document.querySelector(s);
  const shown = (e) => !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
  const rect = (s) => { const e = q(s); return e ? e.getBoundingClientRect() : null; };
  const toc = q('#toc');
  const summary = toc?.querySelector('summary');
  const sv = summary ? getComputedStyle(summary) : null;
  return {
    wide: innerWidth >= 1100,
    headTopics: shown(q('.topics--head')), sideTopics: shown(q('.topics--side')),
    tocOpen: !!toc?.open, tocShown: shown(toc),
    summaryShown: !!summary && sv.pointerEvents !== 'none' && summary.getBoundingClientRect().width > 2,
    side: rect('.post__side'), prose: rect('.prose'), sideTopicsBox: rect('.topics--side'), tocBox: rect('#toc'), sideTags: rect('.tags--side'),
    tocRule: toc ? getComputedStyle(toc).borderTopWidth : null,
    headSummary: toc ? toc.querySelector('summary').textContent.trim() : null,
    h1: document.querySelectorAll('h1').length,
  };
};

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
      await pg.goto(postUrl(MAIN.slug)); await settle(pg);
      for (const m of await pg.evaluate(audit)) note(K, m);
      if (pal === 'light') for (const m of await overlap(pg)) note(K, m);

      // layout by width: right column from 1100px, collapsible block under it
      const L = await pg.evaluate(layout);
      if (L.h1 !== 1) note(K, `${L.h1} h1 on the page`);
      if (L.wide) {
        if (L.headTopics) note(K, 'header Topics visible at 1100px and up');
        if (!L.sideTopics) note(K, 'side Topics not visible at 1100px and up');
        if (!L.tocOpen || !L.tocShown) note(K, 'contents list not open in the right column');
        if (L.summaryShown) note(K, '"On this page" label visible in the right column');
        if (L.side && L.prose && L.side.left < L.prose.right) note(K, `right column (${Math.round(L.side.left)}) overlaps the body (${Math.round(L.prose.right)})`);
        if (L.sideTopicsBox && L.tocBox && L.sideTags && !(L.sideTopicsBox.top < L.sideTags.top && L.sideTags.bottom <= L.tocBox.top + 1)) note(K, 'right column order is not Topics, pills, rule, contents');
        if (L.tocRule !== '2px') note(K, `rule above the contents is ${L.tocRule}, expected 2px`);
        if (pal === 'light') {
          // sticky column: stays in view after a scroll
          await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: 600, behavior: 'instant' }); }); await pg.waitForTimeout(400);
          const sb = await pg.evaluate(() => { const b = document.querySelector('.post__side').getBoundingClientRect(); return [b.top, b.bottom]; });
          if (sb[0] < 0 || sb[0] > 200) note(K, `right column not sticky (top ${Math.round(sb[0])} after scroll)`);
          await pg.evaluate(() => { scrollTo({ top: 0, behavior: 'instant' }); document.documentElement.style.scrollBehavior = ''; });
        }
      } else {
        if (!L.headTopics) note(K, 'header Topics not visible under 1100px');
        if (L.sideTopics) note(K, 'side Topics visible under 1100px');
        if (L.tocOpen) note(K, 'contents block open on load under 1100px');
        if (!L.summaryShown || L.headSummary !== 'On this page') note(K, `collapsible label missing under 1100px ("${L.headSummary}")`);
        if (L.tocBox && L.prose && L.tocBox.bottom > L.prose.top + 1) note(K, 'contents block is not above the body');
        if (pal === 'light') {
          await pg.click('#toc summary'); await pg.waitForTimeout(150);
          if (!(await pg.evaluate(() => document.querySelector('#toc').open))) note(K, 'contents block did not open on tap');
          await pg.click('#toc a[href="#work"]'); await pg.waitForTimeout(700);
          if (await pg.evaluate(() => document.querySelector('#toc').open)) note(K, 'contents block stayed open after choosing a heading');
          const t = await pg.evaluate(() => Math.round(document.getElementById('work').getBoundingClientRect().top));
          if (t < 0 || t > 160) note(K, `#work lands at ${t}px`);
        }
      }
      // code and table scroll inside their own box on a narrow screen
      if (w <= 400) {
        const sc = await pg.evaluate(() => ['.prose pre.chroma', '.prose .tablewrap'].map((s) => { const e = document.querySelector(s); if (!e) return [s, 'missing']; const c = getComputedStyle(e); return [s, e.scrollWidth > e.clientWidth + 1, c.overflowX]; }));
        for (const [s, scrolls, ox] of sc) {
          if (scrolls === 'missing') note(K, `${s} missing`);
          else if (!scrolls) note(K, `${s} does not need to scroll at ${w}px (fixture is wide)`);
          else if (!['auto', 'scroll'].includes(ox)) note(K, `${s} overflows without scrolling (overflow-x ${ox})`);
        }
      }
      // the code surface has syntax colours, and they change with the theme
      const code = await pg.evaluate(() => { const p = document.querySelector('.prose pre.chroma'); const k = p?.querySelector('.kd, .k'); return p && k ? { bg: getComputedStyle(p).backgroundColor, base: getComputedStyle(p).color, kw: getComputedStyle(k).color, str: getComputedStyle(p.querySelector('.s, .s1, .s2') || k).color } : null; });
      if (!code) note(K, 'no chroma code block with a keyword token');
      else {
        if (code.kw === code.base) note(K, 'keyword colour equals the code text colour');
        if (code.bg === 'rgba(0, 0, 0, 0)') note(K, 'code block has no surface');
      }
      if (errs.length) note(K, `console errors: ${errs.join(' ; ').slice(0, 200)}`);
      const realFails = failed.filter((u) => !u.startsWith('https://fonts.')); if (realFails.length) note(K, `failed loads: ${realFails.join(', ')}`);
      if (out && (w === 390 || w === 1190 || w === 1440)) await pg.screenshot({ path: `${out}/${en}-${w}-${pal}.png`, fullPage: true });
      await ctx.close();
    }
  }
  await browser.close();
  console.log(`${en} sizes: ${((Date.now() - t1) / 1000).toFixed(0)}s`);
}

// ------------------------------------------------------------------ cases (once per engine) ------------------------------------------------------------------
const first = Object.keys(launched)[0];
if (!first) note('engines', 'no browser engine could launch');
for (const en of Object.keys(launched)) {
  const browser = await launch(en);
  const isFirst = en === first;
  const fresh = async (opts = {}) => { const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts }); const pg = await ctx.newPage(); pg._errs = []; pg.on('pageerror', (e) => pg._errs.push(e.message)); return [ctx, pg]; };
  const jump = async (pg, y) => { await pg.evaluate((t) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo({ top: t, behavior: 'instant' }); }, y); await pg.waitForTimeout(450); };
  const text = (pg, sel) => pg.$$eval(sel, (els) => els.map((e) => e.textContent.trim().replace(/\s+/g, ' ')));
  const visible = (pg, sel) => pg.evaluate((s) => [...document.querySelectorAll(s)].some((e) => { const c = getComputedStyle(e); const b = e.getBoundingClientRect(); return c.display !== 'none' && c.visibility !== 'hidden' && b.width > 0 && b.height > 0; }), sel);
  const E = (k) => `${en} ${k}`;
  await setMock({});

  // contents list: text decoded once, nested h3, header Topics links
  {
    const [ctx, pg] = await fresh();
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    const links = await text(pg, '#toc .toc__link');
    if (JSON.stringify(links) !== JSON.stringify(TOC_TEXTS)) note(E('contents'), `link text ${JSON.stringify(links)}, expected ${JSON.stringify(TOC_TEXTS)}`);
    if (links.some((t) => /&(amp|rsquo|gt|lt|#)/.test(t))) note(E('contents'), 'entity left in the contents text');
    const nested = await pg.$$eval('#toc ol ol a', (as) => as.map((a) => a.textContent.trim()));
    if (nested.length !== 1 || !nested[0].startsWith('2. Small')) note(E('contents'), `h3 not nested under its h2: ${JSON.stringify(nested)}`);
    const dead = await pg.$$eval('#toc a', (as) => as.map((a) => a.getAttribute('href')).filter((h) => !document.getElementById(h.slice(1))));
    if (dead.length) note(E('contents'), `links with no target: ${dead.join(', ')}`);
    if (await pg.evaluate(() => document.querySelectorAll('#toc').length) !== 1) note(E('contents'), 'expected one contents block');
    // Topics: label, pills as links to the tag page, in the header and in the column
    for (const where of ['head', 'side']) {
      const t = await pg.evaluate((w) => ({ label: document.querySelector(`.topics--${w} .topics__label`)?.textContent.trim(), pills: [...document.querySelectorAll(`.topics--${w} .tag`)].map((a) => [a.textContent.trim(), a.getAttribute('href')]) }), where);
      const want = MAIN.tags.map((n) => [n, `/blog/tag/${tagSlug(n)}`]);
      if (t.label !== 'Topics') note(E(`topics ${where}`), `label "${t.label}"`);
      if (JSON.stringify(t.pills) !== JSON.stringify(want)) note(E(`topics ${where}`), `pills ${JSON.stringify(t.pills)}, expected ${JSON.stringify(want)}`);
    }
    // header
    const hd = await pg.evaluate(() => ({ back: document.querySelector('.post__back')?.getAttribute('href'), backText: document.querySelector('.post__back')?.textContent.trim(), meta: document.querySelector('.post__meta')?.innerText.trim().replace(/\s+/g, ' '), dt: document.querySelector('.post__meta time')?.getAttribute('datetime'), h1: document.querySelector('h1')?.textContent.trim(), lead: document.querySelector('.post__lead')?.textContent.trim() }));
    if (hd.back !== '/blog' || hd.backText !== 'All posts') note(E('header'), `back link ${JSON.stringify([hd.back, hd.backText])}`);
    if (hd.meta !== `${day(MAIN.date)} · ${MAIN.readingTime} min read`) note(E('header'), `meta "${hd.meta}", expected "${day(MAIN.date)} · ${MAIN.readingTime} min read"`);
    if (hd.dt !== MAIN.date.slice(0, 10)) note(E('header'), `datetime ${hd.dt}`);
    if (hd.h1 !== MAIN.title || hd.lead !== MAIN.description) note(E('header'), 'title or description differ from the API');
    if (await pg.evaluate(() => document.querySelector('.navpill a[aria-current="page"]')?.textContent.trim()) !== 'Blog') note(E('nav'), 'Blog is not marked on a post page');
    if (!(await pg.evaluate(() => !!document.querySelector('.navpill__home')))) note(E('nav'), 'no Home link on a post page');
    // body: lists, blockquote, hr, image, code lines
    const body = await pg.evaluate(() => { const p = document.querySelector('.prose'); const o = (s) => !!p.querySelector(s); return { ul: o('ul ul'), ol: o('ol > li'), bq: o('blockquote'), hr: o('hr'), tbl: o('table'), pre: o('pre.chroma span.line > span.cl'), img: o('img'), bqBorder: p.querySelector('blockquote') && getComputedStyle(p.querySelector('blockquote')).borderLeftWidth, hrW: p.querySelector('hr') && getComputedStyle(p.querySelector('hr')).borderTopWidth, w: p.getBoundingClientRect().width, ch: parseFloat(getComputedStyle(p).fontSize) }; });
    for (const k of ['ul', 'ol', 'bq', 'hr', 'tbl', 'pre', 'img']) if (!body[k]) note(E('body'), `fixture lacks ${k}`);
    if (body.bqBorder !== '2px') note(E('body'), `blockquote rule ${body.bqBorder}`);
    if (body.w > 68 * body.ch * 0.62 + 400) note(E('body'), `prose column ${Math.round(body.w)}px is wider than about 68ch`);
    if (pg._errs.length) note(E('page'), `errors: ${pg._errs.join(' ; ').slice(0, 200)}`);
    await ctx.close();
  }

  // a heading with id "work" does not move the nav marker off Blog
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const [ctx, pg] = await fresh({ viewport: { width: w, height: h } });
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    const marker = () => pg.evaluate(() => {
      const nav = document.querySelector('.navpill'); const ink = nav.querySelector('.navpill__ink'); const blog = [...nav.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Blog');
      const cur = [...nav.querySelectorAll('a[aria-current]')].map((a) => `${a.textContent.trim()}=${a.getAttribute('aria-current')}`);
      const x = new DOMMatrix(getComputedStyle(ink).transform).m41;
      return { cur, onBlog: Math.abs(x - blog.offsetLeft) < 2 && Math.abs(parseFloat(ink.style.width) - blog.offsetWidth) < 2 && +getComputedStyle(ink).opacity > 0.5 };
    });
    const before = await marker();
    await pg.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.getElementById('work').scrollIntoView({ block: 'start' }); }); await pg.waitForTimeout(900);
    const after = await marker();
    for (const [when, m] of [['before', before], ['with #work in view', after]]) {
      if (m.cur.join() !== 'Blog=page') note(E(`nav marker ${w}`), `${when}: aria-current ${JSON.stringify(m.cur)}`);
      if (!m.onBlog) note(E(`nav marker ${w}`), `${when}: the marker is not on Blog`);
    }
    if (w >= 1100) {
      const act = await pg.evaluate(() => [...document.querySelectorAll('#toc .is-active')].map((a) => `${a.textContent.trim()}|${a.getAttribute('aria-current')}`));
      if (act.join() !== 'Work|location') note(E('contents active'), `with #work in view: ${JSON.stringify(act)}`);
      await jump(pg, 0);
      if ((await pg.evaluate(() => document.querySelectorAll('#toc .is-active').length)) !== 0) note(E('contents active'), 'a heading is marked at the top of the post');
      // the second heading
      await pg.evaluate(() => { document.getElementById('2-small-revisions--large-revisions').scrollIntoView({ block: 'start' }); }); await pg.waitForTimeout(700);
      const a2 = await text(pg, '#toc .is-active');
      if (a2.join() !== TOC_TEXTS[1]) note(E('contents active'), `at the h3: ${JSON.stringify(a2)}`);
    }
    await ctx.close();
  }

  // post with no h2 or h3: no contents list, no empty block
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    const [ctx, pg] = await fresh({ viewport: { width: w, height: h } });
    await pg.goto(postUrl(NOHEAD)); await settle(pg);
    const s = await pg.evaluate(() => ({ toc: document.querySelectorAll('#toc, details, .toc').length, label: document.body.innerText.includes('On this page'), side: !!document.querySelector('.post__side'), sideTopics: getComputedStyle(document.querySelector('.topics--side') ?? document.body).display, sideH: document.querySelector('.post__side')?.getBoundingClientRect().height ?? 0, h1: document.querySelectorAll('h1').length }));
    if (s.toc) note(E(`no headings ${w}`), 'contents block rendered for a post with no h2 or h3');
    if (s.label) note(E(`no headings ${w}`), '"On this page" shown');
    if (w >= 1100 && (s.sideTopics === 'none' || s.sideH < 40)) note(E('no headings'), 'right column should show the Topics');
    if (s.h1 !== 1) note(E(`no headings ${w}`), 'post did not render');
    if (w >= 1100) {
      const sideBox = await pg.evaluate(() => { const b = document.querySelector('.post__side').getBoundingClientRect(); const t = document.querySelector('.topics--side').getBoundingClientRect(); return b.height - t.height; });
      if (sideBox > 40) note(E('no headings'), `empty space under Topics in the right column (${Math.round(sideBox)}px)`);
    }
    await ctx.close();
  }

  // previous and next
  {
    const [ctx, pg] = await fresh();
    const adj = (slug) => pg.goto(postUrl(slug)).then(() => settle(pg)).then(() => pg.evaluate(() => [...document.querySelectorAll('nav[aria-label="Previous and next posts"] a.adj')].map((a) => ({ href: a.getAttribute('href'), dir: a.querySelector('.adj__dir').textContent.trim().replace(/\s+/g, ' '), title: a.querySelector('.adj__title').textContent.trim(), dt: a.querySelector('time')?.getAttribute('datetime') }))));
    const emptyLinks = () => pg.evaluate(() => [...document.querySelectorAll('main a')].filter((a) => !a.textContent.trim() && !a.getAttribute('aria-label')).length);
    const want = (p, dir) => ({ href: `/blog/${p.slug}`, dir: `${dir} post · ${monthYear(p.date)}`, title: p.title, dt: p.date.slice(0, 10) });
    let a = await adj(MAIN.slug);
    const w2 = [want(list[MAIN_AT + 1], 'Previous'), want(list[MAIN_AT - 1], 'Next')];
    if (JSON.stringify(a) !== JSON.stringify(w2)) note(E('prev/next middle'), `${JSON.stringify(a)} expected ${JSON.stringify(w2)}`);
    const dateOrder = new Date(list[MAIN_AT + 1].date) < new Date(MAIN.date) && new Date(list[MAIN_AT - 1].date) > new Date(MAIN.date);
    if (!dateOrder) note(E('prev/next middle'), 'mock list is not newest first');
    a = await adj(LAST.slug);
    if (JSON.stringify(a) !== JSON.stringify([want(list[list.length - 2], 'Next')])) note(E('prev/next oldest'), `expected only Next, got ${JSON.stringify(a)}`);
    if (await emptyLinks()) note(E('prev/next oldest'), 'an empty link');
    if (await pg.evaluate(() => document.querySelectorAll('nav[aria-label="Previous and next posts"] li').length) !== 2) note(E('prev/next oldest'), 'expected two boxes (one empty, not a link)');
    a = await adj(FIRST.slug);
    if (JSON.stringify(a) !== JSON.stringify([want(list[1], 'Previous')])) note(E('prev/next newest'), `expected only Previous, got ${JSON.stringify(a)}`);
    if (await emptyLinks()) note(E('prev/next newest'), 'an empty link');
    await ctx.close();
  }

  // dates are UTC whatever the reader's time zone
  for (const tz of ['America/Los_Angeles', 'Pacific/Kiritimati']) {
    const [ctx, pg] = await fresh({ timezoneId: tz });
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    const d = await pg.evaluate(() => ({ head: document.querySelector('.post__meta time').textContent.trim(), adj: [...document.querySelectorAll('.adj time')].map((t) => t.textContent.trim()) }));
    if (d.head !== day(MAIN.date)) note(E(`dates ${tz}`), `header date "${d.head}", expected "${day(MAIN.date)}"`);
    if (d.adj.join() !== [monthYear(list[MAIN_AT + 1].date), monthYear(list[MAIN_AT - 1].date)].join()) note(E(`dates ${tz}`), `box dates ${JSON.stringify(d.adj)}`);
    await ctx.close();
  }

  // reading bar and resume
  {
    const [ctx, pg] = await fresh();
    const KEY = 'blog-read-progress';
    const DAYMS = 24 * 3600 * 1000;
    const other = { scrollPercent: 40, lastPosition: 500, contentHeight: 3000, lastRead: Date.now() - DAYMS };
    const stale = { scrollPercent: 10, lastPosition: 100, contentHeight: 3000, lastRead: Date.now() - 31 * DAYMS };
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    await pg.evaluate(([k, o, s]) => localStorage.setItem(k, JSON.stringify({ 'other-post': o, 'stale-post': s })), [KEY, other, stale]);
    await pg.reload(); await settle(pg);
    let st = await pg.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
    if (!st['other-post'] || st['stale-post']) note(E('resume store'), `kept ${Object.keys(st).join(',')}: the 30-day entry must stay and the 31-day entry must go`);
    if (JSON.stringify(st['other-post']) !== JSON.stringify(other)) note(E('resume store'), 'another post\'s entry was changed');
    // reading bar
    const bar = () => pg.evaluate(() => { const b = document.querySelector('#progress'); const c = getComputedStyle(b); return { p: parseFloat(b.style.getPropertyValue('--p') || '0'), h: c.height, pos: c.position, top: b.getBoundingClientRect().top, bg: c.backgroundColor, hidden: b.getAttribute('aria-hidden') }; });
    let b = await bar();
    if (b.h !== '2px' || b.pos !== 'fixed' || b.top !== 0 || b.bg === 'rgba(0, 0, 0, 0)' || b.hidden !== 'true') note(E('reading bar'), `style ${JSON.stringify(b)}`);
    if (b.p !== 0) note(E('reading bar'), `at the top --p is ${b.p}`);
    const maxY = await pg.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    const target = Math.min(1200, Math.round(maxY * 0.5));
    await jump(pg, target); await pg.waitForTimeout(500);
    b = await bar();
    if (!(b.p > 0.05 && b.p < 0.98)) note(E('reading bar'), `mid-article --p is ${b.p}`);
    await jump(pg, maxY); await pg.waitForTimeout(500);
    b = await bar(); if (b.p < 0.99) note(E('reading bar'), `at the end --p is ${b.p}`);
    // the save: same shape as useReadingProgress.ts
    await jump(pg, target); await pg.waitForTimeout(700);
    st = await pg.evaluate((k) => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
    const e = st[MAIN.slug];
    if (!e) note(E('resume save'), `no entry for ${MAIN.slug}`);
    else {
      if (JSON.stringify(Object.keys(e).sort()) !== JSON.stringify(['contentHeight', 'lastPosition', 'lastRead', 'scrollPercent'])) note(E('resume save'), `keys ${Object.keys(e)}`);
      if (Math.abs(e.lastPosition - target) > 3 || e.contentHeight < 1000 || e.scrollPercent < 1 || e.scrollPercent > 100 || Math.abs(Date.now() - e.lastRead) > 15000) note(E('resume save'), `entry ${JSON.stringify(e)} for y=${target}`);
    }
    // restore on a new page: no hash -> back to the position
    const p2 = await ctx.newPage();
    await p2.goto(postUrl(MAIN.slug)); await settle(p2);
    const y = await p2.evaluate(() => scrollY);
    if (Math.abs(y - target) > 12) note(E('resume restore'), `restored to ${y}, expected about ${target}`);
    // an image that arrives late makes the page taller after the script ran: the position is placed again on load
    {
      const slow = await ctx.newPage();
      await slow.route('**/avatar.jpg', async (route) => { await new Promise((r) => setTimeout(r, 1200)); await route.continue(); });
      await slow.goto(postUrl(MAIN.slug), { waitUntil: 'domcontentloaded' }); await slow.waitForTimeout(2800);
      const ys = await slow.evaluate(() => scrollY);
      if (Math.abs(ys - target) > 12) note(E('resume late image'), `restored to ${ys}, expected about ${target}`);
      await slow.close();
    }
    // a changed page height scales the saved position (as the old hook did)
    await p2.evaluate(([k, slug, t, h]) => { const s = JSON.parse(localStorage.getItem(k)); s[slug] = { scrollPercent: 20, lastPosition: t, contentHeight: h, lastRead: Date.now() }; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, MAIN.slug, target, await p2.evaluate(() => document.documentElement.scrollHeight * 2)]);
    await p2.close();
    const p2b = await ctx.newPage();
    await p2b.goto(postUrl(MAIN.slug)); await settle(p2b);
    const y2 = await p2b.evaluate(() => scrollY);
    if (Math.abs(y2 - Math.round(target * 0.5)) > 12) note(E('resume scale'), `scaled to ${y2}, expected about ${Math.round(target * 0.5)}`);
    await p2b.close();
    // hash: the heading wins, the saved position is skipped
    await pg.evaluate(([k, slug, t]) => { const s = JSON.parse(localStorage.getItem(k)); s[slug] = { scrollPercent: 50, lastPosition: t, contentHeight: document.documentElement.scrollHeight, lastRead: Date.now() }; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, MAIN.slug, maxY]);
    const p3 = await ctx.newPage();
    await p3.goto(`${postUrl(MAIN.slug)}#work`); await settle(p3);
    const hs = await p3.evaluate(() => ({ y: scrollY, top: Math.round(document.getElementById('work').getBoundingClientRect().top), max: document.documentElement.scrollHeight - innerHeight }));
    if (hs.top < -2 || hs.top > 200) note(E('resume hash'), `#work at ${hs.top}px: the saved position won over the heading`);
    if (hs.max > 0 && hs.y > hs.max - 5) note(E('resume hash'), 'scrolled to the saved position despite the hash');
    await p3.close();
    // broken storage does not break the page
    await pg.evaluate((k) => localStorage.setItem(k, '{not json'), KEY);
    const p4 = await ctx.newPage(); const errs4 = []; p4.on('pageerror', (er) => errs4.push(er.message));
    await p4.goto(postUrl(MAIN.slug)); await settle(p4);
    if (errs4.length || !(await visible(p4, 'h1'))) note(E('resume'), `broken storage: ${errs4.join(' ; ')}`);
    await p4.close();
    await ctx.close();
  }

  // share: desktop copy, clipboard denied, phone share (ok, AbortError, other error)
  {
    const stub = (mode) => `
      window.__copied = null; window.__shared = null; window.__shareMode = 'ok';
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: ${mode === 'denied' ? "() => Promise.reject(new DOMException('denied', 'NotAllowedError'))" : "(t) => { window.__copied = t; return Promise.resolve(); }"} } });`;
    const shareStub = `
      navigator.share = async (d) => { window.__shared = d; if (window.__shareMode === 'abort') throw new DOMException('closed', 'AbortError'); if (window.__shareMode === 'fail') throw new DOMException('no', 'NotAllowedError'); };`;
    const want = CANON(MAIN.slug);
    const q = '?utm_source=test&x=1';
    const label = (pg, id) => pg.evaluate((i) => document.getElementById(i).textContent.trim(), id);

    // desktop (fine pointer), even when navigator.share exists
    for (const withShare of [false, true]) {
      const [ctx, pg] = await fresh();
      await ctx.addInitScript(stub('ok') + (withShare ? shareStub : ''));
      await pg.goto(postUrl(MAIN.slug, q)); await settle(pg);
      const k = `share desktop${withShare ? ' with navigator.share' : ''}`;
      const vis = { copy: await visible(pg, '#share-copy'), native: await visible(pg, '#share-native'), x: await visible(pg, '#share-x'), li: await visible(pg, '#share-li') };
      if (!vis.copy || vis.native || !vis.x || !vis.li) note(E(k), `keys ${JSON.stringify(vis)}`);
      const hrefs = await pg.evaluate(() => ({ x: document.getElementById('share-x').href, li: document.getElementById('share-li').href, canon: document.querySelector('link[rel=canonical]').href, target: [document.getElementById('share-x').target, document.getElementById('share-li').target], rel: document.getElementById('share-x').rel }));
      if (hrefs.canon !== want) note(E(k), `canonical ${hrefs.canon}`);
      if (!hrefs.x.startsWith('https://twitter.com/intent/tweet?text=') || !decodeURIComponent(hrefs.x).includes(want) || decodeURIComponent(hrefs.x).includes('utm_source')) note(E(k), `X link ${hrefs.x}`);
      if (hrefs.li !== `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(want)}`) note(E(k), `LinkedIn link ${hrefs.li}`);
      if (hrefs.target.join() !== '_blank,_blank' || !/noopener/.test(hrefs.rel)) note(E(k), 'share links do not open safely in a new tab');
      await pg.click('#share-copy'); await pg.waitForTimeout(200);
      if ((await label(pg, 'share-copy')) !== 'Copied') note(E(k), `label after copy "${await label(pg, 'share-copy')}"`);
      if (await pg.evaluate(() => window.__copied) !== want) note(E(k), `copied "${await pg.evaluate(() => window.__copied)}" (query must be left out)`);
      if (await visible(pg, '#share-field')) note(E(k), 'link field shown although copy worked');
      if ((await pg.evaluate(() => document.getElementById('share-live').textContent)) !== 'Link copied') note(E(k), 'no status for screen readers');
      await pg.waitForTimeout(1200);
      if ((await label(pg, 'share-copy')) !== 'Copied') note(E(k), 'label reset before 2 s');
      await pg.waitForTimeout(1100);
      if ((await label(pg, 'share-copy')) !== 'Copy link') note(E(k), `label not reset after 2 s ("${await label(pg, 'share-copy')}")`);
      await ctx.close();
    }
    // real clipboard (Chromium only: the other engines do not take the permission)
    if (en === 'chromium') {
      const [ctx, pg] = await fresh({ permissions: ['clipboard-read', 'clipboard-write'] });
      await pg.goto(postUrl(MAIN.slug, q)); await settle(pg);
      await pg.click('#share-copy'); await pg.waitForTimeout(300);
      const clip = await pg.evaluate(() => navigator.clipboard.readText()).catch((e) => `ERR ${e.message}`);
      if (clip !== want) note(E('share real clipboard'), `clipboard holds "${clip}"`);
      await ctx.close();
    }
    // clipboard denied: the link in a selected field
    {
      const [ctx, pg] = await fresh();
      await ctx.addInitScript(stub('denied'));
      await pg.goto(postUrl(MAIN.slug, q)); await settle(pg);
      await pg.click('#share-copy'); await pg.waitForTimeout(300);
      const f = await pg.evaluate(() => { const i = document.getElementById('share-url'); return { shown: !i.closest('[hidden]') && i.getBoundingClientRect().width > 0, value: i.value, ro: i.readOnly, focus: document.activeElement === i, sel: [i.selectionStart, i.selectionEnd, i.value.length], label: document.getElementById('share-copy').textContent.trim(), name: document.querySelector('label[for=share-url]')?.textContent.trim() }; });
      if (!f.shown || f.value !== want || !f.ro || !f.focus || f.sel[0] !== 0 || f.sel[1] !== f.sel[2]) note(E('share denied'), JSON.stringify(f));
      if (f.label === 'Copied') note(E('share denied'), 'said Copied although the clipboard was blocked');
      await ctx.close();
    }
    // phone: coarse pointer and navigator.share
    const phoneOpts = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: en !== 'firefox' };
    for (const mode of ['ok', 'abort', 'fail']) {
      const [ctx, pg] = await fresh(phoneOpts);
      await ctx.addInitScript(stub('ok') + shareStub);
      await pg.goto(postUrl(MAIN.slug)); await settle(pg);
      const coarse = await pg.evaluate(() => matchMedia('(pointer: coarse)').matches);
      if (!coarse) { note(E('share phone'), 'this engine did not report a coarse pointer; phone share not tested'); await ctx.close(); continue; }
      const K = `share phone (${mode})`;
      const vis = { native: await visible(pg, '#share-native'), copy: await visible(pg, '#share-copy'), x: await visible(pg, '#share-x'), li: await visible(pg, '#share-li') };
      if (!vis.native || vis.copy || vis.x || vis.li) note(E(K), `keys ${JSON.stringify(vis)}: expected one Share key`);
      await pg.evaluate((m) => { window.__shareMode = m; }, mode);
      await pg.tap('#share-native'); await pg.waitForTimeout(300);
      const s = await pg.evaluate(() => ({ shared: window.__shared, copied: window.__copied, label: document.getElementById('share-native').textContent.trim(), field: !document.getElementById('share-field').hidden }));
      if (!s.shared || s.shared.url !== want || s.shared.title !== MAIN.title) note(E(K), `shared ${JSON.stringify(s.shared)}`);
      if (mode === 'ok' && (s.copied || s.label !== 'Share' || s.field)) note(E(K), `after a good share: ${JSON.stringify(s)}`);
      if (mode === 'abort' && (s.copied || s.label !== 'Share' || s.field)) note(E(K), `closing the sheet must do nothing: ${JSON.stringify(s)}`);
      if (mode === 'fail' && (s.copied !== want || s.label !== 'Copied')) note(E(K), `fallback to Copy link failed: ${JSON.stringify(s)}`);
      await ctx.close();
    }
    // phone-sized touch screen without navigator.share: the desktop keys
    {
      const [ctx, pg] = await fresh(phoneOpts);
      await ctx.addInitScript(`${stub('ok')} try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); delete navigator.share; } catch (e) {}`);
      await pg.goto(postUrl(MAIN.slug)); await settle(pg);
      const vis = { native: await visible(pg, '#share-native'), copy: await visible(pg, '#share-copy'), x: await visible(pg, '#share-x'), li: await visible(pg, '#share-li') };
      if (vis.native || !vis.copy || !vis.x || !vis.li) note(E('share touch, no navigator.share'), `keys ${JSON.stringify(vis)}`);
      await ctx.close();
    }
  }

  if (!isFirst) { await browser.close(); continue; }

  // ---- once only (first engine): static checks, errors, no JavaScript ----
  // static
  {
    const pg = await browser.newPage();
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    const s = await pg.evaluate(() => {
      const c = {}; document.querySelectorAll('[id]').forEach((e) => c[e.id] = (c[e.id] || 0) + 1);
      const meta = (p) => document.querySelector(`meta[property="${p}"]`)?.content;
      return {
        ids: Object.entries(c).filter(([, n]) => n > 1).map(([k]) => k),
        noAlt: document.querySelectorAll('img:not([alt])').length,
        unnamed: [...document.querySelectorAll('a, button')].filter((e) => !(e.textContent.trim() || e.getAttribute('aria-label'))).length,
        title: document.title, ogType: meta('og:type'), ogTitle: meta('og:title'), ogImage: meta('og:image'), published: meta('article:published_time'),
        ld: (() => { try { return JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? 'null'); } catch { return 'invalid'; } })(),
        canon: document.querySelector('link[rel=canonical]')?.href, md: document.querySelector('link[rel=alternate][title=Markdown]')?.href,
        anchors: [...document.querySelectorAll('a[href^="#"]')].map((a) => a.getAttribute('href')).filter((h) => h.length > 1 && !document.getElementById(h.slice(1))),
      };
    });
    if (s.ids.length) note('post html', `duplicate ids: ${s.ids.join(', ')}`);
    if (s.noAlt) note('post html', `${s.noAlt} images without alt`);
    if (s.unnamed) note('post html', `${s.unnamed} links/buttons without a name`);
    if (s.anchors.length) note('post html', `anchors with no target: ${s.anchors.join(', ')}`);
    if (s.title !== `${MAIN.title} | Shashwat Dixit`) note('post seo', `title "${s.title}"`);
    if (s.ogType !== 'article' || s.ogTitle !== MAIN.title) note('post seo', `og:type ${s.ogType}, og:title ${s.ogTitle}`);
    if (!s.ogImage?.endsWith(`/og/blog/${MAIN.slug}.png?v=2`)) note('post seo', `og:image ${s.ogImage}`);
    const article = s.ld?.['@graph']?.find((n) => n['@type'] === 'BlogPosting');
    if (!article || article.name !== MAIN.title || article.url !== CANON(MAIN.slug) || article.author?.name !== 'Shashwat Dixit') note('post seo', `JSON-LD BlogPosting ${JSON.stringify(article ?? s.ld)}`);
    if (s.published !== MAIN.date) note('post seo', `article:published_time ${s.published}, expected ${MAIN.date}`);
    if (s.canon !== CANON(MAIN.slug) || s.md !== `${CANON(MAIN.slug)}.md`) note('post seo', `canonical ${s.canon}, markdown ${s.md}`);
    // Topics pill for a tag with a slash
    const slashPost = list.find((p) => p.tags.some((t) => t.includes('/')));
    if (slashPost) {
      await pg.goto(postUrl(slashPost.slug)); await settle(pg);
      const hs = await pg.$$eval('.topics--head .tag', (as) => as.map((a) => a.getAttribute('href')));
      const want = slashPost.tags.map((t) => `/blog/tag/${tagSlug(t)}`);
      if (JSON.stringify(hs) !== JSON.stringify(want) || !hs.some((h) => h.includes('%2F'))) note('topics slash', `hrefs ${JSON.stringify(hs)}, expected ${JSON.stringify(want)}`);
    } else note('topics slash', 'the mock has no tag with a slash');
    await pg.close();
  }

  // unknown slug, API down: /404. Slow post: /404. Neighbour list down or slow: the post still renders.
  {
    const probe = async (slug, mockMode, opts = {}) => {
      await setMock(mockMode);
      const [ctx, pg] = await fresh();
      const t = Date.now();
      const resp = await pg.goto(postUrl(slug), { timeout: 20000, ...opts }).catch((e) => ({ err: e.message }));
      await settle(pg).catch(() => {});
      const r = { path: new URL(pg.url()).pathname, h1: await pg.evaluate(() => document.querySelectorAll('article.post h1').length).catch(() => -1), nav: await pg.evaluate(() => !!document.querySelector('nav[aria-label="Previous and next posts"]')).catch(() => false), toc: await pg.evaluate(() => !!document.querySelector('#toc')).catch(() => false), ms: Date.now() - t, resp };
      await ctx.close();
      return r;
    };
    let r = await probe('no-such-post-xyz', {});
    if (r.path !== '/404') note('unknown slug', `ended on ${r.path}, expected /404`);
    r = await probe(MAIN.slug, { down: true });
    if (r.path !== '/404') note('api down', `ended on ${r.path}, expected /404`);
    r = await probe(MAIN.slug, { failList: true });
    if (r.path !== `/blog/${MAIN.slug}` || r.h1 !== 1 || r.nav || !r.toc) note('list down', `path ${r.path}, h1 ${r.h1}, prev/next ${r.nav}, contents ${r.toc}: the post must render without previous and next`);
    r = await probe(MAIN.slug, { delayMs: 3600 });
    if (r.path !== `/blog/${MAIN.slug}` || r.h1 !== 1 || r.nav) note('list slower than 3 s', `path ${r.path}, h1 ${r.h1}, prev/next ${r.nav}: the post must render without previous and next`);
    if (r.ms > 6500) note('list slower than 3 s', `took ${r.ms} ms: the 3 s cap did not hold`);
    r = await probe(MAIN.slug, { delayMs: 5600 });
    if (r.path !== '/404') note('post slower than 5 s', `ended on ${r.path}, expected /404`);
    r = await probe(MAIN.slug, { delayMs: 800 });
    if (r.path !== `/blog/${MAIN.slug}` || !r.nav) note('slow but fine', `path ${r.path}, prev/next ${r.nav}`);
    await setMock({});
    // list ok but a later page fails: neighbours are optional, the post renders
    r = await probe(MAIN.slug, { failPagesFrom: 1 });
    if (r.path !== `/blog/${MAIN.slug}` || r.h1 !== 1) note('list pages fail', `path ${r.path}: the post must render`);
    await setMock({});
  }

  // no JavaScript: contents open, X and LinkedIn visible, Copy and Share hidden, previous/next there
  {
    const [ctx, pg] = await fresh({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
    await pg.goto(postUrl(MAIN.slug)); await pg.waitForTimeout(500);
    const s = await pg.evaluate(() => ({ open: document.querySelector('#toc')?.open, links: document.querySelectorAll('#toc a').length, prev: document.querySelectorAll('.adj').length }));
    if (!s.open || s.links !== 3) note('no-js', `contents ${JSON.stringify(s)}`);
    if (s.prev !== 2) note('no-js', 'previous/next missing');
    const v = { x: await visible(pg, '#share-x'), li: await visible(pg, '#share-li'), copy: await visible(pg, '#share-copy'), native: await visible(pg, '#share-native'), field: await visible(pg, '#share-field') };
    if (!v.x || !v.li || v.copy || v.native || v.field) note('no-js', `share keys ${JSON.stringify(v)}`);
    await ctx.close();
  }
  // reduced motion: the page and the bar still work
  {
    const [ctx, pg] = await fresh({ reducedMotion: 'reduce' });
    await pg.goto(postUrl(MAIN.slug)); await settle(pg);
    await jump(pg, 800);
    const p = await pg.evaluate(() => parseFloat(document.querySelector('#progress').style.getPropertyValue('--p') || '0'));
    if (!(p > 0)) note('reduced-motion', `reading bar did not move (${p})`);
    await ctx.close();
  }
  await browser.close();
}

console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
console.log(issues.length ? issues.join('\n') : 'NO ISSUES');
process.exit(issues.length ? 1 : 0);
