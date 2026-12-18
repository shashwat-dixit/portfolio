# Home page e2e suites

Playwright checks for the home page (`/`) against a built site and a mock blog API:
`home.mjs` (layout, nav, theme, island) and `analytics.mjs` (PostHog consent and events).

## Run

From `web/`:

```sh
node tests/e2e/run.mjs                   # start mock API, build twice, preview both, run both suites
node tests/e2e/run.mjs --no-build        # reuse dist and dist-analytics (built with PUBLIC_API_URL=http://localhost:8080)
node tests/e2e/run.mjs --only=analytics  # one suite: home or analytics
```

`run.mjs` starts `mock-api.mjs` on :8080 and makes two builds with `PUBLIC_API_URL=http://localhost:8080`:
- `dist` with `PUBLIC_POSTHOG_KEY=off`, previewed on :4321, for `home.mjs` (no PostHog requests).
- `dist-analytics` with a fake key and `PUBLIC_POSTHOG_HOSTS=localhost`, previewed on :4322, for `analytics.mjs`.

It runs the suites, kills all children and exits with the highest exit code.
Exit code 1 means at least one issue; the last output line is `NO ISSUES` when all is well.

Needs the `playwright` package and its browsers (`npx playwright install chromium webkit`).

| Env | Default | Meaning |
| --- | --- | --- |
| `ENGINES` | `chromium,webkit` | Comma list. `firefox` is optional; an engine that cannot launch is reported as `SKIPPED`. |
| `ONE` | unset | Set to run one size (390x844) only. |
| `BASE_URL` | `http://localhost:4321/` | Site under test (used by `home.mjs`). |
| `MOCK_PORT` | `8080` | Mock API port. |
| `E2E_PORT`, `E2E_PH_PORT` | `4321`, `4322` | Preview ports for the two builds. Change them when another preview is running. |
| `SHOT_DIR` | unset | Save full-page screenshots (390 and 1440 wide) here. |

Run the pieces by hand: `node tests/e2e/mock-api.mjs`, then `BASE_URL=... node tests/e2e/home.mjs`.

## Mock API

`mock-api.mjs` serves `GET /api/posts?limit&page`, `GET /api/tags` and `GET /api/posts/:slug` from six fixture posts.
Modes by env at start: `MOCK_DELAY_MS`, `MOCK_DOWN=1`, `MOCK_EMPTY=1`.
Change them while it runs: `POST /__mock` with JSON `{"delayMs":5000,"down":false,"empty":false}`.

## What it checks

- 17 screen sizes (320 to 2560 wide, plus two phone landscapes), light and dark theme (seeded through `localStorage["theme"]`), in each engine:
  sideways scroll, text off-screen or clipped, text spilling out of its box, tap target size, fixed keys covering content, portrait image, console errors, failed loads.
- Light theme only: nav fold and unfold on scroll, Work and Projects links landing below the bar, back-to-top,
  both "Everything I shipped there" links, theme key (`.mode--float`, `.mode--nav`, `.mode--bar`) and persistence after reload, keyboard focus never on hidden elements.
- Once: anchors with targets, duplicate ids, images without alt, unnamed links and buttons, JavaScript off, reduced motion.
- Latest-posts island (mock API): normal (6 rows, first is `index__row--lead`, "Jan 2026"), API down (empty line, no skeleton after 7 s),
  API 5 s slow (empty line within 4.5 s), empty list (empty line), JavaScript off (fallback line, no skeleton).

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
