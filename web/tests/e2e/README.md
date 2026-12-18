# Home page e2e suite

Playwright checks for the home page (`/`) against a built site and a mock blog API.

## Run

From `web/`:

```sh
node tests/e2e/run.mjs              # start mock API, build, preview, run the checks
node tests/e2e/run.mjs --no-build   # reuse the existing build (the build must have used PUBLIC_API_URL=http://localhost:8080)
```

`run.mjs` starts `mock-api.mjs` on :8080, builds with `PUBLIC_API_URL=http://localhost:8080`,
starts `astro preview --port 4321`, runs `home.mjs`, kills all children and exits with the suite's exit code.
Exit code 1 means at least one issue; the last output line is `NO ISSUES` when all is well.

Needs the `playwright` package and its browsers (`npx playwright install chromium webkit`).

| Env | Default | Meaning |
| --- | --- | --- |
| `ENGINES` | `chromium,webkit` | Comma list. `firefox` is optional; an engine that cannot launch is reported as `SKIPPED`. |
| `ONE` | unset | Set to run one size (390x844) only. |
| `BASE_URL` | `http://localhost:4321/` | Site under test (used by `home.mjs`). |
| `MOCK_PORT` | `8080` | Mock API port. |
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

## CI

CI does not run this suite yet. Run it by hand before a release.
