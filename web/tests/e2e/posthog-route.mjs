// Stands in for the Caddy /sd-relay proxy in e2e runs: serves the posthog-js SDK files from the
// posthog-js dev dependency and answers every other /sd-relay request with 200. Records the events.
import { readFileSync, existsSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../node_modules/posthog-js/dist');

// Event bodies arrive as JSON, base64 "data=" form fields or gzip. Return the event names.
export const eventNames = (req) => {
  const buf = req.postDataBuffer();
  if (!buf) return [];
  let text = '';
  try { text = gunzipSync(buf).toString(); } catch { text = buf.toString(); }
  if (text.startsWith('data=')) text = Buffer.from(decodeURIComponent(text.slice(5)), 'base64').toString();
  try {
    const body = JSON.parse(text);
    const list = Array.isArray(body) ? body : body.batch || [body];
    return list.map((e) => e.event).filter(Boolean);
  } catch { return []; }
};

// PostHog drops events from browsers that look like bots: a HeadlessChrome user agent or brand,
// or navigator.webdriver (isLikelyBot in @posthog/browser-common).
// Pass these options to browser.newContext() so the test browser looks like a normal visitor.
export const HUMAN = {
  userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36',
};

// opts.block: abort every /sd-relay request (an ad blocker). Returns the list of captured events.
export const routePosthog = async (ctx, opts = {}) => {
  const events = [];
  await ctx.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false });
    Object.defineProperty(Navigator.prototype, 'userAgentData', { get: () => undefined });
  });
  await ctx.route('**/sd-relay/**', async (route) => {
    const req = route.request();
    if (opts.block) return route.abort('blockedbyclient');
    const { pathname } = new URL(req.url());
    const file = pathname.startsWith('/sd-relay/static/') ? path.join(dist, path.basename(pathname)) : '';
    if (file && existsSync(file)) return route.fulfill({ status: 200, contentType: 'application/javascript', body: readFileSync(file) });
    if (pathname.endsWith('.js')) return route.fulfill({ status: 200, contentType: 'application/javascript', body: '' });
    if (req.method() === 'POST') events.push(...eventNames(req));
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{"status":1}' });
  });
  return events;
};
