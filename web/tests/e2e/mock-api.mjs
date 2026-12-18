// Mock blog API for the e2e suite. Serves fixture posts on :8080 (env MOCK_PORT).
// Modes (env at start, or POST /__mock with JSON {delayMs, down, empty} at any time):
//   MOCK_DELAY_MS  delay every response by this many ms
//   MOCK_DOWN=1    answer 503 to every API request
//   MOCK_EMPTY=1   return 0 posts
import http from 'node:http';

const port = Number(process.env.MOCK_PORT || 8080);
const mode = {
  delayMs: Number(process.env.MOCK_DELAY_MS || 0),
  down: process.env.MOCK_DOWN === '1',
  empty: process.env.MOCK_EMPTY === '1',
};

const post = (slug, title, description, date, readingTime) => ({
  slug, title, description, date: `${date}T00:00:00Z`, readingTime, tags: ['code'], status: 'published', cover: '',
});
const POSTS = [
  post('what-300-code-reviews-taught-me', 'What I Learned Shipping 300 Code Reviews in 1.5 Years as a Fresher', 'From fixing undefined variables to decomposing a monolith: a career progression compressed into data.', '2026-01-05', 9),
  post('django-orm-query-optimization', 'Optimizing Django ORM Queries', 'Practical patterns for eliminating N+1 queries, reducing p90 latency, and knowing when to split an API endpoint.', '2025-11-29', 8),
  post('custom-search-for-embedded-content', 'Custom Ctrl f For Embedded Content', 'How to intercept the browser’s native find dialog and implement scoped search within', '2025-10-11', 7),
  post('abc', 'Preventing Architectural Decay with Custom Lint Rules', 'How a 43-line Python script saved our team from re-introducing the same structural problem every sprint.', '2025-08-30', 6),
  post('structured-logging-celery-tasks', 'Adding Structured Logging to Celery Tasks Without Touching Every Task', 'How a single signal handler gave us argument-level observability across 50+ background jobs.', '2025-08-08', 6),
  post('django-monolith-decomposition', 'Decomposing A Django Monolith', 'How I extracted two full-stack modules from a production Django app without downtime, and what I’d do differently next time.', '2025-07-02', 7),
];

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
        send(res, 200, mode);
      } catch { send(res, 400, { error: 'bad json' }); }
    });
    return;
  }
  setTimeout(() => {
    if (mode.down) return send(res, 503, { error: 'mock api down' });
    if (req.method !== 'GET') return send(res, 405, { error: 'method not allowed' });
    if (url.pathname === '/api/posts') {
      const limit = Math.max(1, Number(url.searchParams.get('limit')) || 10);
      const page = Math.max(1, Number(url.searchParams.get('page')) || 1);
      const all = mode.empty ? [] : POSTS;
      return send(res, 200, { posts: all.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: all.length, totalPages: Math.ceil(all.length / limit) } });
    }
    if (url.pathname === '/api/tags') return send(res, 200, { tags: mode.empty ? [] : [{ name: 'code', count: POSTS.length }] });
    const m = url.pathname.match(/^\/api\/posts\/([^/]+)$/);
    if (m) {
      const p = POSTS.find((x) => x.slug === m[1]);
      return p ? send(res, 200, { ...p, content: `# ${p.title}\n\nMock body.`, html: `<p>Mock body.</p>` }) : send(res, 404, { error: 'not found' });
    }
    send(res, 404, { error: 'not found' });
  }, mode.delayMs);
}).listen(port, () => console.log(`mock api on :${port}`));
