# End-to-end tests

Playwright runs against a built site and a mock blog API. The suites cover the home and 404 pages, the blog list and tag pages, individual posts, and analytics consent.

## Run

From `web/`:

```sh
node tests/e2e/run.mjs                   # start mock API, build twice, preview both, run all suites
node tests/e2e/run.mjs --no-build        # reuse dist and dist-analytics (built with PUBLIC_API_URL=http://localhost:8080)
node tests/e2e/run.mjs --only=analytics  # run one of: home, blog, post, analytics
```

`run.mjs` starts `mock-api.mjs` on :8080 and makes two builds with `PUBLIC_API_URL=http://localhost:8080`:
- `dist` with `PUBLIC_POSTHOG_KEY=off`, previewed on :4321, for `home.mjs`, `blog.mjs`, and `post.mjs`.
- `dist-analytics` with a fake key and `PUBLIC_POSTHOG_HOSTS=localhost`, previewed on :4322, for `analytics.mjs`.

It runs the suites, kills all children and exits with the highest exit code.
Exit code 1 means at least one issue; the last output line is `NO ISSUES` when all is well.

Needs the `playwright` package and its browsers (`npx playwright install chromium webkit`).

| Env | Default | Meaning |
| --- | --- | --- |
| `ENGINES` | `chromium,webkit` | Comma list. `firefox` is optional; an engine that cannot launch is reported as `SKIPPED`. |
| `ONE` | unset | Set to run one size (390x844) only. |
| `BASE_URL` | `http://localhost:4321/` | Site under test (used by every suite). |
| `MOCK_URL` | `http://localhost:$MOCK_PORT` | Mock API, for the suites to switch its modes. |
| `FEATURES_ONLY` | unset | `blog.mjs` only: skip the layout audit and run the behaviour checks. |
| `MOCK_PORT` | `8080` | Mock API port. |
| `E2E_PORT`, `E2E_PH_PORT` | `4321`, `4322` | Preview ports for the two builds. Change them when another preview is running. |
| `SHOT_DIR` | unset | Save full-page screenshots (390 and 1440 wide) here. |

Run the pieces by hand: `node tests/e2e/mock-api.mjs`, then `BASE_URL=... node tests/e2e/home.mjs` (or `blog.mjs`).

## Mock API

`mock-api.mjs` serves 14 published posts, newest first, dates `YYYY-MM-DDT00:00:00Z`: the 6 real posts (tag `code`) and 8 more
(tags `Go`, `System Design`, `Payments`, and one post tagged `CI/CD`; the post dated 2024-12-01 shows a UTC-versus-local date;
slug `no-headings-post` has a body with no h2 or h3). Pills therefore read: code 6, Go 4, Payments 3, System Design 3, CI/CD 1.

| Route | Answer |
| --- | --- |
| `GET /api/posts?page&limit&tag` | `{posts, pagination:{page,limit,total,totalPages}}`. `tag` matches `slugify(tag)`. A page past the end has no posts. |
| `GET /api/tags` | `{tags:[{id,name,slug,count}]}`. Like the real API it counts drafts: it includes `political` (count 8), which has no published post. |
| `GET /api/posts/:slug` | A full post (`slug,title,description,contentHtml,contentMd,tags,date,updated,cover,readingTime,author`), 404 for an unknown slug. One shared body (headings with ids `what-i-wish-id-known-on-day-1`, `2-small-revisions--large-revisions` and `work`, inline code, a chroma code block with one long line, a table, an image, a nested `ul`, `ol`, `blockquote`, `hr`); `no-headings-post` has none of the headings. |

Modes by env at start, or `POST /__mock` with JSON at any time (the reply is the current mode). CORS is `*`.

| Switch | Env | Effect |
| --- | --- | --- |
| `delayMs` | `MOCK_DELAY_MS` | Delay every response. |
| `down` | `MOCK_DOWN=1` | Every request answers 503. |
| `empty` | `MOCK_EMPTY=1` | 0 posts, no tags. |
| `failPagesFrom` | `MOCK_FAIL_PAGES_FROM=N` | List requests with `page >= N` answer 503 (0 = off). A scroll-only failure: the full list (`limit=100`, page 1) still works with N=2. |
| `failList` | `MOCK_FAIL_LIST=1` | `GET /api/posts` answers 503; `/api/posts/:slug` and `/api/tags` still work. |

Example: `{"delayMs":5000,"down":false,"empty":false,"failPagesFrom":0,"failList":false}`. A `POST` changes only the keys it names.

## What it checks

- 17 screen sizes (320 to 2560 wide, plus two phone landscapes), light and dark theme (seeded through `localStorage["theme"]`), in each engine:
  sideways scroll, text off-screen or clipped, text spilling out of its box, tap target size, fixed keys covering content, portrait image, console errors, failed loads.
- Light theme only: nav fold and unfold on scroll, Work and Projects links landing below the bar, back-to-top,
  both "Everything I shipped there" links, theme key (`.mode--float`, `.mode--nav`, `.mode--bar`) and persistence after reload, keyboard focus never on hidden elements.
- Once: anchors with targets, duplicate ids, images without alt, unnamed links and buttons, JavaScript off, reduced motion.
- Latest-posts island (mock API): normal (6 rows, first is `index__row--lead`, "Jan 2026"), API down (empty line, no skeleton after 7 s),
  API 5 s slow (empty line within 4.5 s), empty list (empty line), JavaScript off (fallback line, no skeleton).

- Blog list (`blog.mjs`), per engine, size and theme, on `/blog` and `/blog/tag/go`: the same layout audit, the nav (Home link, Blog marked `aria-current="page"`),
  heading and search on one row, pills present; on `/blog` again after scrolling to the end, so the appended rows are audited too.
- Blog list, once (a reader in America/New_York): 10 server rows, first row lead, "Jan 2026", pill counts and order, hrefs (`/blog/tag/ci%2Fcd`), no `political` pill;
  JavaScript off (pills are links, search hidden, "Older posts" to `?page=2`, `?page=abc` is page 1); `/blog?tag=System%20Design` is a 301 to the tag page;
  `/blog?tag=political` shows "No posts tagged" with a link to all posts; API down or list endpoint down is a 503 "The blog is unavailable" on both pages;
  `getAllPosts` slower than 3 s leaves the pills out; scroll (3 skeleton rows, 14 rows, "That is every post.", UTC dates on appended rows, no refetch at the end);
  a failed scroll page (message, Try again, retry works); search (typo match, one full-list fetch, no match and Clear, sentinel paused, typing before the list arrives shows skeletons,
  tag page search stays in the tag and sends `tag=`); search unavailable (pills stay and navigate, Try again); pill filters in place without a URL change (clear by active pill and All, pages come back);
  tag pages (active pill, title, `data-tag`, another pill and All navigate, "CI/CD", empty tag, scroll sends `tag=go`).

Scrolls use `behavior: 'instant'`; smooth CSS scrolling would race the checks.

## PostHog (`analytics.mjs`)

`posthog-route.mjs` stands in for the Caddy `/sd-relay` proxy: it serves the SDK files from the `posthog-js`
dev dependency, answers every other `/sd-relay` request with 200, and records event names. It also makes the
test browser pass PostHog's bot filter (user agent, `navigator.webdriver`, `navigator.userAgentData`).

- Banner layout at all 17 sizes in Chromium (390, 768 and 1440 in WebKit), both themes: inside the viewport, not over
  the hero keys or the floating theme key, keys at least 44px. On phones it stays hidden until the hero keys scroll away.
- No answer: cookieless `$pageview`, no `ph_` cookie, nothing in `localStorage` or `sessionStorage`.
- Allow: `$opt_in`, a `ph_` cookie, the banner stays gone after a reload.
- No thanks: no cookie, cookieless events go on, the footer link reopens the banner and moves focus to it.
- `?notrack=1`: no `/sd-relay` requests and no banner; `?notrack=0` brings PostHog back.
- Blocked SDK: no banner, no footer link, no page error.
- The theme key sends `theme_changed`.

## CI

CI does not run this suite yet. Run it by hand before a release.
