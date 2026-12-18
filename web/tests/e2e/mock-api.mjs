// Mock blog API for the e2e suite. Serves fixture posts on :8080 (env MOCK_PORT).
// Modes (env at start, or POST /__mock with JSON at any time; the reply is the current mode):
//   delayMs / MOCK_DELAY_MS=ms          delay every response by this many ms
//   down / MOCK_DOWN=1                  answer 503 to every API request
//   empty / MOCK_EMPTY=1                return 0 posts (and no tags)
//   failPagesFrom / MOCK_FAIL_PAGES_FROM=N   list requests with page >= N answer 503 (0 = off)
//   failList / MOCK_FAIL_LIST=1         GET /api/posts answers 503; /api/posts/:slug and /api/tags still work
// Contract (the blog and post e2e suites rely on it):
//   14 published posts, newest first, dates ISO "YYYY-MM-DDT00:00:00Z".
//   GET /api/posts?page&limit&tag   filters by slugify(tag), pages, returns {posts, pagination}.
//   GET /api/tags                   {tags:[{id,name,slug,count}]}. Like the real API it counts drafts: "political" has no published post.
//   GET /api/posts/:slug            a full Post for every fixture slug, 404 otherwise.
//   Every post shares one body; slug "no-headings-post" has a body without h2 or h3.
import http from 'node:http';

const port = Number(process.env.MOCK_PORT || 8080);
const mode = {
  delayMs: Number(process.env.MOCK_DELAY_MS || 0),
  down: process.env.MOCK_DOWN === '1',
  empty: process.env.MOCK_EMPTY === '1',
  failPagesFrom: Number(process.env.MOCK_FAIL_PAGES_FROM || 0),
  failList: process.env.MOCK_FAIL_LIST === '1',
};

// the backend rule (web/src/lib/tags.ts): lower(trim(name)), spaces to "-"
const slugify = (name) => name.trim().replaceAll(' ', '-').toLowerCase();

const post = (slug, title, description, date, readingTime, tags) => ({
  slug, title, description, date: `${date}T00:00:00Z`, readingTime, tags, status: 'published', cover: '',
});
const POSTS = [
  post('what-300-code-reviews-taught-me', 'What I Learned Shipping 300 Code Reviews in 1.5 Years as a Fresher', 'From fixing undefined variables to decomposing a monolith: a career progression compressed into data.', '2026-01-05', 9, ['code']),
  post('django-orm-query-optimization', 'Optimizing Django ORM Queries', 'Practical patterns for eliminating N+1 queries, reducing p90 latency, and knowing when to split an API endpoint.', '2025-11-29', 8, ['code']),
  post('custom-search-for-embedded-content', 'Custom Ctrl f For Embedded Content', 'How to intercept the browser’s native find dialog and implement scoped search within', '2025-10-11', 7, ['code']),
  post('abc', 'Preventing Architectural Decay with Custom Lint Rules', 'How a 43-line Python script saved our team from re-introducing the same structural problem every sprint.', '2025-08-30', 6, ['code']),
  post('structured-logging-celery-tasks', 'Adding Structured Logging to Celery Tasks Without Touching Every Task', 'How a single signal handler gave us argument-level observability across 50+ background jobs.', '2025-08-08', 6, ['code']),
  post('django-monolith-decomposition', 'Decomposing A Django Monolith', 'How I extracted two full-stack modules from a production Django app without downtime, and what I’d do differently next time.', '2025-07-02', 7, ['code']),
  post('idempotency-keys-for-payment-webhooks', 'Idempotency keys for payment webhooks', 'How I made a webhook handler safe to run twice, with one unique constraint and one status column.', '2025-06-11', 8, ['Payments', 'System Design']),
  post('connection-pooling-in-go', 'Connection pooling in Go without surprises', 'Four pool settings that decide whether a traffic spike is a slow minute or an outage.', '2025-05-20', 7, ['Go']),
  post('designing-a-rate-limiter', 'Designing a rate limiter you can explain on one page', 'A token bucket, a Redis key and a clear answer for what happens when Redis is down.', '2025-04-02', 6, ['System Design', 'Go']),
  post('reconciling-refunds', 'Reconciling refunds across two payment providers', 'Why the ledger must be the source of truth, and how a nightly job finds the gaps.', '2025-03-09', 8, ['Payments']),
  post('a-retry-queue-in-go', 'A retry queue in 200 lines of Go', 'Backoff, jitter and a dead-letter table, with no broker to run.', '2025-01-26', 7, ['Go', 'System Design']),
  post('faster-ci-pipelines', 'Cutting a CI pipeline from 22 minutes to 6', 'Caching, test sharding and the one step that was running twice.', '2024-12-01', 6, ['CI/CD']),
  post('no-headings-post', 'A short note without headings', 'One page of plain paragraphs, for the post page with no contents list.', '2024-11-03', 3, ['Go']),
  post('emi-edge-cases', 'Handling EMI edge cases without double charging', 'Part payments, failed instalments and the one state that must never repeat.', '2024-09-22', 6, ['Payments']),
];

// the shared post body: goldmark-style HTML with chroma classes, as the live API renders it
const BODY = `<p>This is the opening paragraph. It has <code>inline code</code> and a <a href="/blog">link</a>.</p>
<h2 id="what-i-wish-id-known-on-day-1">What I Wish I&rsquo;d Known on Day 1</h2>
<p>Read the <code>git log</code> before you write the first line. The history explains most of the odd choices.</p>
<h3 id="2-small-revisions--large-revisions">2. Small revisions &gt; large revisions</h3>
<p>A small change is read in minutes. A large one waits for days, and then it gets a lazy review.</p>
<pre tabindex="0" class="chroma"><code><span class="line"><span class="cl"><span class="kd">func</span> <span class="nf">Add</span><span class="p">(</span><span class="nx">a</span><span class="p">,</span> <span class="nx">b</span> <span class="kt">int</span><span class="p">)</span> <span class="kt">int</span> <span class="p">{</span>
</span></span><span class="line"><span class="cl">	<span class="c1">// keep it small: this comment is long on purpose, so a phone has to scroll the code block sideways</span>
</span></span><span class="line"><span class="cl">	<span class="k">return</span> <span class="nx">a</span> <span class="o">+</span> <span class="nx">b</span>
</span></span><span class="line"><span class="cl"><span class="p">}</span>
</span></span></code></pre>
<h2 id="work">Work</h2>
<p>A heading with the id <code>work</code> must not move the nav marker.</p>
<table>
<thead>
<tr>
<th>Metric</th>
<th>Before</th>
<th>After</th>
</tr>
</thead>
<tbody>
<tr>
<td>p90 latency</td>
<td>820 ms</td>
<td>240 ms</td>
</tr>
<tr>
<td>Queries per request</td>
<td>41</td>
<td>6</td>
</tr>
</tbody>
</table>
<p><img src="/avatar.jpg" alt="A portrait used as a sample image"></p>
<ul>
<li>First point</li>
<li>Second point with <code>code</code>
<ul>
<li>A nested point</li>
</ul>
</li>
</ul>
<hr>
<ol>
<li>First step</li>
<li>Second step</li>
</ol>
<blockquote>
<p>Make the change easy, then make the easy change.</p>
</blockquote>
<p>The closing paragraph.</p>`;
const BODY_NO_HEADINGS = `<p>This note has no headings. It is a few plain paragraphs.</p>
<p>The second paragraph has <code>inline code</code> and nothing else of note.</p>
<p>The third paragraph closes the note.</p>`;

const fullPost = (p) => ({
  slug: p.slug,
  title: p.title,
  description: p.description,
  contentHtml: p.slug === 'no-headings-post' ? BODY_NO_HEADINGS : BODY,
  contentMd: `# ${p.title}\n\nMock body.`,
  tags: p.tags,
  date: p.date,
  updated: p.date,
  cover: '',
  readingTime: p.readingTime,
  author: 'Shashwat Dixit',
});

// like the real API: counts every post, drafts included. "political" is a draft-only tag.
const tagList = () => {
  const names = new Map();
  POSTS.forEach((p) => p.tags.forEach((t) => names.set(slugify(t), { name: t, count: (names.get(slugify(t))?.count || 0) + 1 })));
  const tags = [...names].map(([slug, v], i) => ({ id: i + 1, name: v.name, slug, count: v.count }));
  tags.push({ id: tags.length + 1, name: 'political', slug: 'political', count: 8 });
  return tags;
};

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' });
  res.end(JSON.stringify(body));
};

http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${port}`);
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/__mock' && req.method === 'POST') {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      try {
        const b = JSON.parse(raw || '{}');
        if ('delayMs' in b) mode.delayMs = Number(b.delayMs) || 0;
        if ('down' in b) mode.down = !!b.down;
        if ('empty' in b) mode.empty = !!b.empty;
        if ('failPagesFrom' in b) mode.failPagesFrom = Number(b.failPagesFrom) || 0;
        if ('failList' in b) mode.failList = !!b.failList;
        send(res, 200, mode);
      } catch { send(res, 400, { error: 'bad json' }); }
    });
    return;
  }
  setTimeout(() => {
    if (mode.down) return send(res, 503, { error: 'mock api down' });
    if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });
    if (url.pathname === '/api/posts') {
      if (mode.failList) return send(res, 503, { error: 'mock list failure' });
      const limit = Math.max(1, Number(url.searchParams.get('limit')) || 10);
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
      if (mode.failPagesFrom > 0 && page >= mode.failPagesFrom) return send(res, 503, { error: 'mock page failure' });
      const tag = url.searchParams.get('tag');
      let all = mode.empty ? [] : POSTS;
      if (tag) all = all.filter((p) => p.tags.some((t) => slugify(t) === slugify(tag)));
      return send(res, 200, { posts: all.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) } });
    }
    if (url.pathname === '/api/tags') return send(res, 200, { tags: mode.empty ? [] : tagList() });
    const m = url.pathname.match(/^\/api\/posts\/([^/]+)$/);
    if (m) {
      const slug = decodeURIComponent(m[1]);
      const p = POSTS.find((x) => x.slug === slug);
      return p ? send(res, 200, fullPost(p)) : send(res, 404, { error: 'not found' });
    }
    send(res, 404, { error: 'not found' });
  }, mode.delayMs);
}).listen(port, () => console.log(`mock api on :${port}`));
