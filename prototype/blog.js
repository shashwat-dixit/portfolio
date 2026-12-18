/* Blog prototype: sample data, a simulated API, and the scripts for blog.html and post.html.
   Nothing here talks to a server. Delays are timers. */
(() => {
  'use strict';

  /* ---------- data ---------- */
  // The first six are the real published posts (all tagged "code"). The rest are samples (sample: true).
  const POSTS = [
    { slug: 'what-300-code-reviews-taught-me', date: '2026-01-05T00:00:00Z', min: 9, tags: ['code'], title: 'What I Learned Shipping 300 Code Reviews in 1.5 Years as a Fresher', description: 'From fixing undefined variables to decomposing a monolith: a career progression compressed into data.' },
    { slug: 'django-orm-query-optimization', date: '2025-11-29T00:00:00Z', min: 8, tags: ['code'], title: 'Optimizing Django ORM Queries', description: 'Practical patterns for eliminating N+1 queries, reducing p90 latency, and knowing when to split an API endpoint.' },
    { slug: 'custom-search-for-embedded-content', date: '2025-10-11T00:00:00Z', min: 7, tags: ['code'], title: 'Custom Ctrl f For Embedded Content', description: 'How to intercept the browser’s native find dialog and implement scoped search within' },
    { slug: 'abc', date: '2025-08-30T00:00:00Z', min: 6, tags: ['code'], title: 'Preventing Architectural Decay with Custom Lint Rules', description: 'How a 43-line Python script saved our team from re-introducing the same structural problem every sprint.' },
    { slug: 'structured-logging-celery-tasks', date: '2025-08-08T00:00:00Z', min: 6, tags: ['code'], title: 'Adding Structured Logging to Celery Tasks Without Touching Every Task', description: 'How a single signal handler gave us argument-level observability across 50+ background jobs.' },
    { slug: 'django-monolith-decomposition', date: '2025-07-02T00:00:00Z', min: 7, tags: ['code'], title: 'Decomposing A Django Monolith', description: 'How I extracted two full-stack modules from a production Django app without downtime, and what I’d do differently next time.' },
    { sample: true, slug: 'sample-payment-webhook-idempotency', date: '2025-06-11T00:00:00Z', min: 8, tags: ['payments', 'system design'], title: 'Sample: Idempotency keys for payment webhooks', description: 'How I made a webhook handler safe to run twice, with one unique constraint and one status column.' },
    { sample: true, slug: 'sample-connection-pooling-in-go', date: '2025-05-20T00:00:00Z', min: 7, tags: ['go', 'postgres'], title: 'Sample: Connection pooling in Go without surprises', description: 'Four pool settings that decide whether a traffic spike is a slow minute or an outage.' },
    { sample: true, slug: 'sample-reading-a-postgres-query-plan', date: '2025-04-29T00:00:00Z', min: 9, tags: ['postgres'], title: 'Sample: Reading a Postgres query plan, line by line', description: 'What each node in EXPLAIN ANALYZE tells you, and the two numbers I check first.' },
    { sample: true, slug: 'sample-a-rate-limiter-on-one-page', date: '2025-04-02T00:00:00Z', min: 6, tags: ['system design', 'go'], title: 'Sample: Designing a rate limiter you can explain on one page', description: 'A token bucket, a Redis key and a clear answer for what happens when Redis is down.' },
    { sample: true, slug: 'sample-reconciling-refunds', date: '2025-03-09T00:00:00Z', min: 8, tags: ['payments'], title: 'Sample: Reconciling refunds across two payment providers', description: 'Why the ledger must be the source of truth, and how a nightly job finds the gaps.' },
    { sample: true, slug: 'sample-partial-indexes', date: '2025-02-17T00:00:00Z', min: 5, tags: ['postgres'], title: 'Sample: Partial indexes that paid for themselves', description: 'Three indexes that cover under 2% of the rows and removed the slowest queries on the page.' },
    { sample: true, slug: 'sample-a-retry-queue-in-go', date: '2025-01-26T00:00:00Z', min: 7, tags: ['go', 'system design'], title: 'Sample: A retry queue in 200 lines of Go', description: 'Backoff, jitter and a dead-letter table, with no broker to run.' },
    { sample: true, slug: 'sample-read-path-write-path', date: '2024-12-15T00:00:00Z', min: 10, tags: ['system design', 'postgres'], title: 'Sample: Why we split the read path from the write path', description: 'One service, two models, and the replica lag we had to learn to live with.' },
    { sample: true, slug: 'sample-emi-edge-cases', date: '2024-11-03T00:00:00Z', min: 6, tags: ['payments'], title: 'Sample: Handling EMI edge cases without double charging', description: 'Part payments, failed instalments and the one state that must never repeat.' },
    { sample: true, slug: 'sample-table-driven-tests-in-go', date: '2024-09-22T00:00:00Z', min: 5, tags: ['go', 'code'], title: 'Sample: Table-driven tests in Go that stay readable', description: 'Name every case, keep the table flat and let the failure message say what broke.' },
    { sample: true, slug: 'sample-zero-downtime-column-rename', date: '2024-08-04T00:00:00Z', min: 6, tags: ['postgres'], title: 'Sample: Zero-downtime column renames in Postgres', description: 'Add, backfill, switch and drop: four deploys instead of one risky one.' },
    { sample: true, slug: 'sample-cache-with-an-owner', date: '2024-06-16T00:00:00Z', min: 4, tags: ['system design'], title: 'Sample: Caching with a clear owner for every key', description: 'A cache is easy to add and hard to remove. Give each key one writer and one expiry rule.' },
  ];
  const PAGE_SIZE = 6;
  const PAGE_DELAY = 900;
  const SEARCH_DELAY = 800;
  const FULL_LIMIT = 100;

  const $ = (s, r = document) => r.querySelector(s);
  const delay = (ms) => new Promise((res) => setTimeout(res, ms));

  /* ---------- dates: always UTC, so one post never shows two dates ---------- */
  const FMT = {
    my: new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' }),
    full: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
  };
  const fmtDate = (iso, kind = 'my') => FMT[kind].format(new Date(iso));
  document.querySelectorAll('time[datetime]').forEach((t) => {
    t.textContent = fmtDate(t.getAttribute('datetime') + 'T00:00:00Z', t.dataset.fmt || 'my');
  });

  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rowHtml = (p) => `<li><a class="index__row" href="post.html?slug=${encodeURIComponent(p.slug)}">` +
    `<time class="index__date num" datetime="${p.date.slice(0, 10)}">${fmtDate(p.date)}</time>` +
    `<span class="index__title">${esc(p.title)}</span>` +
    `<span class="index__line">${esc(p.description)}</span>` +
    `<span class="index__len">${p.min} min</span></a></li>`;
  const skelHtml = (n) => Array.from({ length: n }, () => '<li class="skel" aria-hidden="true"><div class="index__row">' +
    '<span class="index__date"><span class="skel__bar skel__bar--date"></span></span>' +
    '<span class="index__title"><span class="skel__bar"></span><span class="skel__bar skel__bar--short"></span></span>' +
    '<span class="index__line"><span class="skel__bar"></span><span class="skel__bar"></span><span class="skel__bar skel__bar--short"></span></span>' +
    '<span class="index__len"><span class="skel__bar skel__bar--len"></span></span>' +
    '</div></li>').join('');

  /* ---------- simulated API ---------- */
  const failLoad = $('#fail-load');
  const failSearch = $('#fail-search');
  const params = new URLSearchParams(location.search);
  const searchShouldFail = params.get('failsearch') === '1';

  // GET /api/posts?page=n&limit=6 (the scroll list)
  const fetchPage = async (page) => {
    await delay(PAGE_DELAY);
    if (failLoad && failLoad.checked) { failLoad.checked = false; throw new Error('forced failure'); }
    const start = (page - 1) * PAGE_SIZE;
    return { posts: POSTS.slice(start, start + PAGE_SIZE), hasMore: start + PAGE_SIZE < POSTS.length };
  };
  // the full list: pages through limit=100 until done, like getAllPosts() in web/src/lib/api.ts
  const fetchAll = async () => {
    await delay(SEARCH_DELAY);
    if (searchShouldFail) throw new Error('forced failure');
    const all = [];
    for (let page = 1, more = true; more; page++) {
      const start = (page - 1) * FULL_LIMIT;
      all.push(...POSTS.slice(start, start + FULL_LIMIT));
      more = start + FULL_LIMIT < POSTS.length;
    }
    return all;
  };

  /* ---------- blog index ---------- */
  const initIndex = () => {
    const list = $('#list');
    if (!list) return;
    const q = $('#q'), pills = $('#pills'), status = $('#status'), notice = $('#notice');
    const more = $('#more'), end = $('#end'), loaderror = $('#loaderror'), retry = $('#retry'), sentinel = $('#sentinel');

    // page 1 is already in the HTML; `paged` holds every page loaded so far
    let paged = POSTS.slice(0, PAGE_SIZE);
    let nextPage = 2;
    let done = POSTS.length <= PAGE_SIZE;
    let loading = false;
    let loadFailed = false;
    let full = null;           // the full list, once fetched
    let fullState = 'loading'; // loading | ready | error
    let tag = '';
    if (failSearch) failSearch.checked = searchShouldFail;

    // pills count tags from published posts only; tags with no post never show.
    // (In the port the server renders these. The counts come from the same list.)
    const tagCounts = () => {
      const m = new Map();
      POSTS.forEach((p) => p.tags.forEach((t) => m.set(t, (m.get(t) || 0) + 1)));
      return [...m].filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    };
    const renderPills = () => {
      const items = [['', POSTS.length], ...tagCounts()];
      pills.innerHTML = items.map(([t, n]) => `<li><button type="button" class="btn btn--sm pill" data-tag="${esc(t)}" aria-pressed="${t === tag}">${t ? esc(t) : 'All'} <span class="pill__n">${n}</span></button></li>`).join('');
    };

    const filterActive = () => q.value.trim() !== '' || tag !== '';
    const match = (p) => {
      if (tag && !p.tags.includes(tag)) return false;
      const words = q.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const hay = `${p.title} ${p.description} ${p.tags.join(' ')}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    };

    const setNotice = (html) => { notice.hidden = !html; notice.innerHTML = html || ''; };
    const showMore = (state) => { // state: 'sentinel' | 'end' | 'error' | 'none'
      end.hidden = state !== 'end';
      loaderror.hidden = state !== 'error';
      sentinel.hidden = state !== 'sentinel';
    };

    const render = () => {
      const active = filterActive();
      list.hidden = false;
      status.textContent = '';
      if (fullState === 'error') {
        setNotice('<p class="notice__text">Search is unavailable</p><button type="button" class="btn btn--sm" data-act="retry-search">Try again</button>');
        q.disabled = true; pills.hidden = true;
      } else {
        setNotice('');
        q.disabled = false; pills.hidden = false;
      }
      if (fullState === 'error' || !active) {
        // the paged list, with every page loaded so far
        list.innerHTML = paged.map(rowHtml).join('');
        showMore(loadFailed ? 'error' : done ? 'end' : 'sentinel');
        observe();
        return;
      }
      // a filter is on: no sentinel, matches come from the full list
      showMore('none');
      if (fullState === 'loading') { list.innerHTML = skelHtml(3); return; }
      const hits = full.filter(match);
      if (!hits.length) {
        list.hidden = true;
        const what = q.value.trim() ? `No posts match “${esc(q.value.trim())}”${tag ? ` in ${esc(tag)}` : ''}.` : `No posts tagged ${esc(tag)}.`;
        setNotice(`<p class="notice__text">${what}</p><button type="button" class="btn btn--sm" data-act="clear">Clear</button>`);
        return;
      }
      list.innerHTML = hits.map(rowHtml).join('');
      status.textContent = `${hits.length} ${hits.length === 1 ? 'post' : 'posts'}`;
    };

    /* infinite scroll */
    let io = null;
    const observe = () => {
      if (!io) return;
      io.unobserve(sentinel);
      if (!filterActive() && !done && !loadFailed) io.observe(sentinel);
    };
    const loadMore = async () => {
      if (loading || done || loadFailed || filterActive()) return;
      loading = true;
      list.insertAdjacentHTML('beforeend', skelHtml(3));
      try {
        const { posts, hasMore } = await fetchPage(nextPage);
        paged = paged.concat(posts); nextPage++; done = !hasMore;
        loading = false;
        if (!filterActive()) { list.querySelectorAll('.skel').forEach((s) => s.remove()); list.insertAdjacentHTML('beforeend', posts.map(rowHtml).join('')); showMore(done ? 'end' : 'sentinel'); }
        else render(); // the reader filtered while the page was loading
      } catch (e) {
        loading = false; loadFailed = true;
        if (!filterActive()) { list.querySelectorAll('.skel').forEach((s) => s.remove()); showMore('error'); }
      }
      observe();
    };
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) loadMore(); }, { rootMargin: '300px 0px' });
    }
    retry.addEventListener('click', () => { loadFailed = false; showMore('sentinel'); loadMore(); });

    /* the one full-list fetch, on page load */
    const startFetch = () => {
      fullState = 'loading';
      fetchAll()
        .then((all) => { full = all; fullState = 'ready'; }, () => { fullState = 'error'; q.value = ''; tag = ''; })
        .then(() => { renderPills(); if (fullState === 'error' || filterActive()) render(); });
    };

    /* events */
    q.addEventListener('input', render);
    pills.addEventListener('click', (e) => {
      const b = e.target.closest('[data-tag]'); if (!b) return;
      const t = b.dataset.tag;
      tag = (t === tag) ? '' : t;
      renderPills(); render();
      const again = [...pills.querySelectorAll('[data-tag]')].find((x) => x.dataset.tag === tag); if (again) again.focus();
    });
    notice.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]'); if (!act) return;
      if (act.dataset.act === 'clear') { q.value = ''; tag = ''; renderPills(); render(); q.focus(); }
      if (act.dataset.act === 'retry-search') {
        // a retry runs the same single fetch again (the forced failure only applies to the first load)
        fullState = 'loading'; setNotice(''); q.disabled = false; pills.hidden = false; render();
        delay(SEARCH_DELAY).then(() => { full = POSTS.slice(); fullState = 'ready'; renderPills(); render(); });
      }
    });
    if (failSearch) failSearch.addEventListener('change', () => {
      const u = new URL(location.href);
      if (failSearch.checked) u.searchParams.set('failsearch', '1'); else u.searchParams.delete('failsearch');
      location.href = u.toString();
    });

    /* start */
    renderPills();
    const t0 = params.get('tag');
    if (t0 && tagCounts().some(([t]) => t === t0)) { tag = t0; renderPills(); }
    startFetch();
    // first paint keeps the server-rendered rows: only re-render once there is something to change
    if (filterActive()) render(); else { showMore(done ? 'end' : 'sentinel'); observe(); }
  };

  /* ---------- blog post ---------- */
  const initPost = () => {
    const article = $('.post');
    if (!article) return;
    const prose = $('#prose');

    /* the post comes from ?slug= (in the port the server renders it). Only the title, date, tags and
       the previous and next boxes change here; the body is the one shared sample body. A missing or
       unknown slug keeps the post that is in the HTML. */
    const wanted = params.get('slug');
    let at = POSTS.findIndex((p) => p.slug === wanted);
    if (at < 0) at = POSTS.findIndex((p) => p.slug === article.dataset.slug);
    const post = POSTS[at];
    const slug = post.slug;
    const older = POSTS[at + 1], newer = POSTS[at - 1]; // previous = older, next = newer; the ends have one side only
    const tagsHtml = post.tags.map((t) => `<li><a class="tag" href="blog.html?tag=${encodeURIComponent(t)}">${esc(t)}</a></li>`).join('');
    const adjHtml = (p, dir) => p
      ? `<li class="cell"><a class="adj" href="post.html?slug=${encodeURIComponent(p.slug)}">` +
        `<span class="adj__dir">${dir} post · <time class="num" datetime="${p.date.slice(0, 10)}">${fmtDate(p.date)}</time></span>` +
        `<span class="adj__title">${esc(p.title)}</span></a></li>`
      : '<li class="cell cell--empty" aria-hidden="true"></li>';
    const canonical = `https://shashwatdixit.com/blog/${post.slug}`;
    article.dataset.slug = slug;
    document.title = `${post.title} | Shashwat Dixit`;
    $('meta[name="description"]').content = post.description;
    $('link[rel="canonical"]').href = canonical;
    const when = $('#post-date');
    when.setAttribute('datetime', post.date.slice(0, 10)); when.textContent = fmtDate(post.date, 'full');
    $('#post-min').textContent = `${post.min} min read`;
    $('.post__title').textContent = post.title;
    $('.post__lead').textContent = post.description;
    $('#tags-head').innerHTML = tagsHtml; $('#tags-side').innerHTML = tagsHtml;
    $('#share-x').href = `https://x.com/intent/post?url=${encodeURIComponent(canonical)}&text=${encodeURIComponent(post.title)}`;
    $('#share-li').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonical)}`;
    $('#adjacent').innerHTML = adjHtml(older, 'Previous') + adjHtml(newer, 'Next');
    document.documentElement.classList.remove('post-pending');

    /* reading progress bar */
    const bar = $('#progress');
    const setBar = () => {
      const r = prose.getBoundingClientRect();
      const span = r.height - innerHeight;
      const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : (r.bottom <= innerHeight ? 1 : 0);
      bar.style.setProperty('--p', p.toFixed(4));
    };

    /* resume: scroll position per post, 30 days (same shape as web/src/hooks/useReadingProgress.ts) */
    const KEY = 'blog-read-progress';
    const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
    const getStore = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
    const setStore = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} };
    const store = getStore();
    const now = Date.now();
    Object.keys(store).forEach((k) => { if (now - store[k].lastRead >= MAX_AGE) delete store[k]; });
    setStore(store);
    const saved = store[slug];
    // a #heading link wins over the saved position
    if (!location.hash && saved && saved.lastPosition > 0 && saved.contentHeight > 0 && scrollY < 5) {
      const ratio = document.documentElement.scrollHeight / saved.contentHeight;
      scrollTo({ top: Math.round(saved.lastPosition * ratio), behavior: 'instant' });
    }
    let timer = null;
    const save = () => {
      const s = getStore();
      const h = document.documentElement.scrollHeight;
      s[slug] = { scrollPercent: Math.round((scrollY / Math.max(1, h - innerHeight)) * 100), lastPosition: scrollY, contentHeight: h, lastRead: Date.now() };
      setStore(s);
    };
    let pickHook = () => {};
    addEventListener('scroll', () => { setBar(); pickHook(); clearTimeout(timer); timer = setTimeout(save, 300); }, { passive: true });
    addEventListener('resize', setBar);
    setBar();

    /* TOC: open on wide screens, closed under 1100px; the active heading is marked */
    const toc = $('#toc');
    const wide = matchMedia('(min-width: 1100px)');
    const syncToc = () => { toc.open = wide.matches; const s = toc.querySelector('summary'); s.tabIndex = wide.matches ? -1 : 0; };
    syncToc();
    wide.addEventListener('change', syncToc);
    toc.addEventListener('click', (e) => { if (e.target.closest('a') && !wide.matches) toc.open = false; });
    toc.querySelector('summary').addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });
    const links = [...toc.querySelectorAll('a[href^="#"]')];
    const heads = links.map((a) => document.getElementById(a.hash.slice(1))).filter(Boolean);
    let active = null;
    const mark = (id) => {
      if (id === active) return;
      active = id;
      links.forEach((a) => { const on = a.hash.slice(1) === id; a.classList.toggle('is-active', on); if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    };
    // the active heading is the last one that has reached the upper third of the window
    const pick = () => {
      const line = innerHeight * 0.35;
      let hit = null;
      heads.forEach((h) => { if (h.getBoundingClientRect().top <= line) hit = h; });
      mark(hit ? hit.id : null);
    };
    if ('IntersectionObserver' in window) {
      // each heading crossing the band wakes the check; no scroll listener is needed for it
      const io = new IntersectionObserver(pick, { rootMargin: '0px 0px -65% 0px', threshold: [0, 1] });
      heads.forEach((h) => io.observe(h));
    }
    // a jump (a TOC link, the resume) can skip a heading without any crossing, so the scroll also asks
    pickHook = pick;
    addEventListener('resize', pick);
    pick();

    /* share */
    const url = ($('link[rel="canonical"]') || {}).href || location.href;
    const title = $('.post__title').textContent.trim();
    const nativeKey = $('#share-native'), copyKey = $('#share-copy');
    const xLink = $('#share-x'), liLink = $('#share-li');
    const field = $('#share-field'), fieldInput = $('#share-url'), live = $('#share-live');
    const phone = !!navigator.share && matchMedia('(pointer: coarse)').matches;
    let resetTimer = null;
    const flash = (key, text) => {
      if (!key.dataset.label) key.dataset.label = key.textContent;
      key.textContent = text; live.textContent = 'Link copied';
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => { key.textContent = key.dataset.label; live.textContent = ''; }, 2000);
    };
    const copyLink = async (key) => {
      try {
        if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('no clipboard');
        await navigator.clipboard.writeText(url);
        field.hidden = true;
        flash(key, 'Copied');
      } catch (e) {
        // clipboard denied: show the link in a selected field so the reader can copy by hand
        fieldInput.value = url;
        field.hidden = false;
        fieldInput.focus(); fieldInput.select();
      }
    };
    if (phone) {
      nativeKey.hidden = false; xLink.hidden = true; liLink.hidden = true;
      nativeKey.addEventListener('click', async () => {
        try { await navigator.share({ title, url }); }
        catch (err) { if (!err || err.name !== 'AbortError') copyLink(nativeKey); }
      });
    } else {
      copyKey.hidden = false;
      copyKey.addEventListener('click', () => copyLink(copyKey));
    }
  };

  initIndex();
  initPost();
})();
