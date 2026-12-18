# Portfolio — Shashwat Dixit

Personal portfolio and blog. Go backend syncs markdown from GitLab, stores in PostgreSQL with Redis caching, serves via REST API. Astro frontend renders the portfolio and blog at `shashwatdixit.com`.

## System Architecture

```
┌──────────────┐    weekly sync    ┌──────────────────────────────────────┐
│  GitLab Repo │ ───────────────── │           Go Backend (:8080)         │
│  (markdown)  │   git pull        │                                      │
└──────────────┘                   │  ┌────────┐  ┌───────────────────┐   │
                                   │  │ Sync   │  │ REST API          │   │
                                   │  │Service │  │ /api/posts        │   │
                                   │  └───┬────┘  │ /api/posts/:slug  │   │
                                   │      │       │ /api/tags         │   │
                                   │      ▼       │ /api/sync         │   │
                                   │  ┌────────┐  │ /api/feed.xml     │   │
                                   │  │  PG    │  │ /api/health       │   │
                                   │  │  DB    │◄─┤                   │   │
                                   │  └────────┘  └────────┬──────────┘   │
                                   │                       │              │
                                   │  ┌────────┐           │              │
                                   │  │ Redis  │◄──────────┘              │
                                   │  │ Cache  │  cache-aside             │
                                   │  └────────┘                          │
                                   └──────────────┬───────────────────────┘
                                                  │ JSON
                                                  ▼
                                   ┌──────────────────────────────────────┐
                                   │      Astro Frontend (:4321)          │
                                   │                                      │
                                   │  shashwatdixit.com      → portfolio  │
                                   │  shashwatdixit.com/blog → blog list  │
                                   │  shashwatdixit.com/blog/:slug → post │
                                   │                                      │
                                   │  Fuse.js client-side search          │
                                   │  localStorage reading progress       │
                                   └──────────────────────────────────────┘
```

## Tech Stack

| Layer | Choice |
| --- | --- |
| **Backend** | Go 1.26, chi router, pgx/v5, go-redis/v9, goldmark |
| **Database** | PostgreSQL (posts, tags) |
| **Cache** | Redis (response cache, 7-day TTL, flush on sync) |
| **Frontend** | Astro 7 with the Node adapter. Static Astro components and small TypeScript scripts. No React and no UI framework. |
| **Styling** | Plain CSS with OKLCH tokens in `web/src/styles/site/` |
| **Search** | Fuse.js (client-side fuzzy search, loaded only when the reader searches or filters) |
| **Content** | Markdown in GitLab repo, parsed by backend |
| **Fonts** | Libre Franklin 400, 700, 800 (`@fontsource/libre-franklin`) |
| **Animation** | CSS transitions only, off under reduced motion |
| **Theming** | A warm (light) and a night (dark) palette. The choice is stored in `localStorage["theme"]`. A first visit follows the system setting. |

## Home page

The design system is in [`design.md`](design.md): colours, type, spacing, components, page structure and responsive rules. Every new page follows it. The static prototype in `prototype/` is the reference for the look: `index.html` (home), `blog.html` (blog index) and `post.html` (blog post).

From top to bottom, the home page has:

1. A nav pill that folds into a back-to-top key once the page scrolls.
2. The hero, with Email me and Blog keys.
3. The about grid: Interview Kickstart (the top 5 shipped points), the photo, Bengaluru, NMIT and IEEE beside Instahyre.
4. The statement, then "Four numbers I moved".
5. Where I've worked (every shipped point), then the projects.
6. The latest posts, the skills grid (3 x 2 boxes with logos) and the footer.

All of the text comes from `web/src/data/resume.ts`.

- The page is prerendered. Two small scripts run on it: `web/src/scripts/nav.ts` (nav fold, active link) and `web/src/scripts/theme.ts` (theme key).
- The latest posts come from a server island (`LatestPosts.astro`). It asks the API for 6 posts with a 3 s timeout. Skeleton rows show while it loads. If the API is down, slow or empty, a line points to the blog.
- Server islands need a fixed `ASTRO_KEY` at build time. Without it, a page opened before a deploy shows the fallback line instead of the posts. See [Deployment](#deployment).

## Blog pages

`/blog`, `/blog/tag/{slug}`, `/blog/{slug}` and the 404 page use the same design and `SiteLayout` as the home page ("Blog pages" in `design.md`).

**Index and tag pages**

- The server renders the first page of posts and the tag pills. A pill counts only published posts and links to its tag page.
- `web/src/scripts/list.ts` adds fuzzy search, in-place tag filtering on `/blog`, and infinite scroll. Skeleton rows show only while data loads.
- `/blog?tag=X` is a 301 to `/blog/tag/{slug}`.
- Without JavaScript, an "Older posts" link pages through `?page=N`. The script hides it once infinite scroll is ready.

**Post page**

- The contents list comes from the h2 and h3 headings, built on the server (`lib/toc.ts`).
- Wide tables scroll inside their own box (`lib/tables.ts`). Code blocks get a theme for each palette.
- Many posts open with their description in italics. The header already shows the description, so `lib/post-body.ts` drops that opening when it repeats it.
- `web/src/scripts/post.ts` runs the reading bar, the resume position, the current heading in the contents list, and share.
- Previous and next come from the full post list. If that list fails or takes over 3 s, the post renders without them.

**API calls**

- `fetchAPI` (`lib/api.ts`) times out after 5 s.
- Optional calls (the post list for pills, and previous and next) go through `allPostsWithin()`, capped at 3 s, so they never hold the page.

## Directory Structure

```
portfolio/
├── README.md
├── design.md                         # Design system (colours, type, components, layout)
├── docker-compose.yml
├── prototype/                        # Static HTML/CSS reference for the design
│
├── backend/                          # Go backend
│   ├── cmd/
│   │   └── server/
│   │       └── main.go              # entrypoint
│   ├── internal/
│   │   ├── config/
│   │   │   └── config.go            # env-based configuration
│   │   ├── handler/
│   │   │   ├── posts.go             # GET /api/posts, GET /api/posts/:slug
│   │   │   ├── tags.go              # GET /api/tags
│   │   │   ├── sync.go              # POST /api/sync
│   │   │   └── feed.go              # GET /api/feed.xml
│   │   ├── middleware/
│   │   │   ├── cache.go             # Redis response caching
│   │   │   └── cors.go              # CORS for frontend
│   │   ├── model/
│   │   │   └── post.go              # Post, Tag structs
│   │   ├── repository/
│   │   │   ├── post_repo.go         # PostgreSQL post queries
│   │   │   ├── tag_repo.go          # PostgreSQL tag queries
│   │   │   └── syndication_repo.go  # Medium / Substack remote IDs
│   │   ├── service/
│   │   │   ├── sync_service.go      # GitLab clone/pull, parse, upsert, cross-post
│   │   │   ├── syndication.go      # Cross-post orchestration
│   │   │   ├── medium.go            # Medium REST API client
│   │   │   ├── substack.go          # Substack draft/publish client
│   │   │   ├── post_service.go      # Post retrieval logic
│   │   │   └── markdown.go          # frontmatter parsing + md→HTML
│   │   └── cache/
│   │       └── redis.go             # Redis client, key patterns, invalidation
│   ├── migrations/
│   │   ├── 001_initial.sql          # DDL for posts, tags, post_tags
│   │   └── 002_post_syndications.sql # Remote IDs for Medium / Substack
│   ├── Dockerfile
│   ├── go.mod
│   └── go.sum
│
└── web/                              # Astro frontend
    ├── astro.config.mjs
    ├── package.json
    ├── tsconfig.json
    ├── public/                       # Static assets (avatar, fonts, icons)
    ├── scripts/                      # OG image generator
    ├── tests/e2e/                    # Playwright suites + mock API (see Tests)
    └── src/
        ├── data/
        │   ├── resume.ts             # All the site's text: hero, work, figures, skills, projects
        │   └── config.ts             # Site settings, SEO, API base URL
        ├── components/
        │   ├── site/                 # Home page: Topbar, Hero, About, Figures, Work,
        │   │                         #   Projects, LatestPosts (server island), Skills, Footer
        │   └── blog/                 # Blog: header, pills, rows, list states, Older posts link,
        │                             #   post header, contents, reading bar, share, previous/next
        ├── layouts/
        │   └── SiteLayout.astro      # Every page
        ├── lib/                      # api, dates, tags, toc, tables, post-body, og, share,
        │                             #   ai-content (+ *.test.ts)
        ├── middleware.ts             # Markdown for agents (see Testing AI access)
        ├── pages/
        │   ├── index.astro           # Home page (prerendered)
        │   ├── 404.astro
        │   ├── blog/                 # index, [slug], tag/[tag]
        │   ├── og/                   # OG images
        │   └── *.md.ts, llms*.txt.ts, robots.txt.ts, sitemap.xml.ts
        ├── scripts/
        │   ├── nav.ts                # Nav fold and active link
        │   ├── theme.ts              # Theme key
        │   ├── list.ts               # Blog list: search, tag filter, infinite scroll
        │   └── post.ts               # Post: reading bar, resume, contents, share
        └── styles/site/              # tokens, base, site, index, blog and post CSS
```

## Blog Frontmatter Schema

Markdown files in the GitLab repo use this YAML frontmatter:

```yaml
---
title: "What I am learning in 2026"
slug: what-i-am-learning-2026
date: 2025-01-25
updated: 2025-02-01            # optional
tags: [code, engineering, personal]
description: "Short summary for listings and SEO"
cover: /images/learning-2026.jpg  # optional
status: published              # published | draft | writing
---
```

The backend auto-generates OG/Twitter/SEO metadata from these fields. `status: writing` posts are ignored during sync. `draft` posts are stored but not served publicly.

## Database Schema

```sql
CREATE TABLE posts (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug         TEXT UNIQUE NOT NULL,
    title        TEXT NOT NULL,
    description  TEXT,
    content_md   TEXT NOT NULL,
    content_html TEXT NOT NULL,
    cover_image  TEXT,
    status       TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
    reading_time INT  NOT NULL DEFAULT 0,
    author       TEXT NOT NULL DEFAULT 'Shashwat Dixit',
    published_at TIMESTAMPTZ,
    updated_at   TIMESTAMPTZ,
    gitlab_sha   TEXT,
    created_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tags (
    id   SERIAL PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    slug TEXT UNIQUE NOT NULL
);

CREATE TABLE post_tags (
    post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
    tag_id  INT  REFERENCES tags(id)  ON DELETE CASCADE,
    PRIMARY KEY (post_id, tag_id)
);

CREATE INDEX idx_posts_status       ON posts(status);
CREATE INDEX idx_posts_published_at ON posts(published_at DESC);
CREATE INDEX idx_posts_slug         ON posts(slug);
CREATE INDEX idx_tags_slug          ON tags(slug);

CREATE TABLE post_syndications (
    post_id      UUID REFERENCES posts(id) ON DELETE CASCADE,
    platform     TEXT NOT NULL CHECK (platform IN ('medium', 'substack')),
    remote_id    TEXT NOT NULL,
    remote_url   TEXT,
    content_hash TEXT NOT NULL DEFAULT '',
    created_at   TIMESTAMPTZ DEFAULT NOW(),
    updated_at   TIMESTAMPTZ DEFAULT NOW(),
    PRIMARY KEY (post_id, platform)
);
```

## REST API

```
GET  /api/posts                   List published posts
     ?tag=engineering             Filter by tag
     ?page=1&limit=10            Pagination
     ?q=search+term              Search (title + description)
     Response: { posts: [...], pagination: { page, limit, total, totalPages } }

GET  /api/posts/:slug             Single post with full HTML
     ?format=md                   Raw markdown (YAML frontmatter + body)
     Header: Accept: text/markdown
     JSON: { slug, title, description, contentHtml, contentMd, tags, date, updated, cover, readingTime }

GET  /api/tags                    All tags with post counts
     Response: { tags: [{ name, slug, count }] }

POST /api/sync                    Trigger GitLab sync (protected)
     Header: X-API-Key: <secret>
     Response: { synced, created, updated, deleted,
                 medium?: { created, updated, skipped, failed, errors? },
                 substack?: { created, updated, skipped, failed, errors? } }

GET  /api/feed.xml                RSS 2.0 feed (full HTML in content:encoded)

GET  /api/health                  Health check
```

## Redis Caching

| Key Pattern | Content | TTL |
| --- | --- | --- |
| `blog:post:{slug}` | Single post JSON | 7 days |
| `blog:posts:list:{tag}:{page}:{limit}` | Post list JSON | 7 days |
| `blog:tags:all` | Tags list JSON | 7 days |

On `POST /api/sync`, all `blog:*` keys are flushed. Cache-aside pattern: handler checks Redis first, falls back to PG, writes to Redis on miss.

HTTP response headers for CDN caching:

- Single post: `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`
- List/tags: `Cache-Control: public, max-age=3600, stale-while-revalidate=86400`

## GitLab Sync Flow

```
POST /api/sync (protected by X-API-Key)
  │
  ├─ 1. git clone --depth=1 (or git pull) the GitLab blog repo
  ├─ 2. Walk all *.md files
  ├─ 3. For each file:
  │     ├─ Parse YAML frontmatter
  │     ├─ Skip if status == "writing"
  │     ├─ Compute content hash, compare with gitlab_sha in DB
  │     ├─ If new/changed:
  │     │     ├─ Convert markdown → HTML (goldmark + syntax highlighting)
  │     │     ├─ Calculate reading time (words / 200 wpm)
  │     │     └─ Upsert post + tags in PostgreSQL
  │     └─ If unchanged: skip
  ├─ 4. Delete DB posts whose slugs no longer exist in repo
  ├─ 5. Flush all Redis blog:* keys
  ├─ 6. Cross-post published articles to Medium / Substack when configured
  └─ 7. Return sync summary
```

Automated via GitHub Actions (Tuesday 9:00 AM IST / 3:30 AM UTC) in `.github/workflows/deploy.yml`.

## Cross-posting (Medium and Substack)

After the GitLab pull, `POST /api/sync` syndicates every **published** post that is new or whose content hash changed. Drafts and `writing` posts are never sent. Each platform is skipped when its credentials are unset, so local sync still works without them.

Posts are recorded in `post_syndications` so a later sync will not create duplicates. Canonical URL is always `https://shashwatdixit.com/blog/{slug}` (or `SITE_URL`).

| Platform | How it publishes | Updates | Default |
| --- | --- | --- | --- |
| **Medium** | Official REST API (`GET /v1/me`, then `POST /v1/users/{id}/posts`) | No — Medium cannot edit via API, so later edits stay on the site only | `MEDIUM_PUBLISH_STATUS=public` |
| **Substack** | Unofficial publication API (`POST /api/v1/drafts`, optional publish) | Yes — changed posts are `PUT` back to the same draft/post | Drafts only (`SUBSTACK_PUBLISH=false`) |

Add these to `.env` on the server (and restart the backend). They are **not** GitHub Actions secrets — the weekly `POST /api/sync` already runs on the host.

```env
# Medium — Settings → Security and apps → Integration tokens
MEDIUM_TOKEN=your-integration-token
# MEDIUM_PUBLICATION_ID=           # optional: post under a publication instead of your profile
# MEDIUM_PUBLISH_STATUS=public     # public | draft | unlisted

# Substack — Chrome DevTools → Application → Cookies → substack.com → substack.sid
SUBSTACK_PUBLICATION_URL=https://yourname.substack.com
SUBSTACK_SID=s%3A...your-session-cookie
# SUBSTACK_CONNECT_SID=            # optional; defaults to the same value as SUBSTACK_SID
# SUBSTACK_COOKIES=                # optional full Cookie header instead of SID
# SUBSTACK_PUBLISH=false           # true publishes on Substack without emailing subscribers
```

Medium no longer issues integration tokens for many new accounts; existing tokens still work. If Settings has no Integration tokens section, leave `MEDIUM_TOKEN` empty.

Substack has no official write API. The session cookie expires — when drafts stop appearing, copy a fresh `substack.sid` into `.env` and restart. `SUBSTACK_PUBLISH=true` publishes on the web with `send: false` so it does **not** email the list; review and send from Substack if you want an email.

**RSS import (no cookie):** Substack Settings → Import accepts the site feed. `GET /api/feed.xml` now includes full HTML in `content:encoded`. Re-import with “Update existing posts” when you want a manual refresh. The API path is still better for ongoing weekly sync.

A failed Medium/Substack call does not fail GitLab sync. Counts land on the sync JSON as `medium` / `substack`.

## Request Flow

```
Browser → GET shashwatdixit.com/blog/some-post
  │
  ├─ Caddy/Nginx reverse proxy → Astro (:4321)
  │
  ├─ Astro SSR page → fetch GET /api/posts/some-post → Go backend (:8080)
  │     │
  │     ├─ Redis cache hit? → return cached JSON
  │     └─ Cache miss → query PG → cache in Redis → return JSON
  │
  ├─ Astro renders HTML with post content
  └─ Browser: localStorage saves reading progress on scroll
```

## Frontend: Client-Side Search (Fuse.js)

The first focus on the search box (or the first pill click on `/blog`) loads every post in pages of 100 from `GET /api/posts`, and loads `fuse.js` beside it. The list is fetched once per page view.

- Keys: title (weight 0.4), description (0.3) and tags (0.3).
- `threshold: 0.35` with `ignoreLocation: true`. One-swap typos match ("djnago", "celrey"), and unrelated words do not.
- Search filters as you type, with no delay. While a search or a tag filter is active, scrolling does not load more pages. Clearing the filter brings back the list as it was.
- If the list cannot load, a line and a Try again key replace the results.

## Frontend: Reading Progress (Device-Level)

No backend involvement. `web/src/scripts/post.ts` keeps the shape the old React hook wrote, so saved positions survived the redesign:

```
localStorage key: "blog-read-progress"
Value: {
  [slug]: {
    scrollPercent: 0-100,
    lastPosition: scrollY pixels,
    contentHeight: document height at save time,
    lastRead: unix timestamp
  }
}
```

- The reading bar at the top of the post shows how far through the body the reader is.
- The position saves 300 ms after scrolling stops, and the post opens there next time.
- Entries older than 30 days are removed.

## Local Development

### Prerequisites

- Docker & Docker Compose
- Node.js ≥ 22
- pnpm

### 1. Configure environment

```bash
cp .env.example .env
```

Fill in the GitLab credentials in `.env`:

```env
GITLAB_REPO=https://gitlab.com/shashwat-dixit/blog.git
GITLAB_TOKEN=glpat-xxxxxxxxxxxxxxxxxxxx
SYNC_API_KEY=any-secret-string-for-local
# Optional cross-post — see "Cross-posting (Medium and Substack)"
# MEDIUM_TOKEN=
# SUBSTACK_PUBLICATION_URL=https://yourname.substack.com
# SUBSTACK_SID=
```

The remaining values (PostgreSQL, Redis, CORS) are overridden by `docker-compose.local.yml` for local development — no need to change them.

### 2. Start the backend

```bash
docker compose -f docker-compose.local.yml up -d
```

This starts three containers:

| Service    | Port   | Details                          |
| ---------- | ------ | -------------------------------- |
| PostgreSQL | `5432` | User `postgres`, password `postgres`, DB `portfolio` |
| Redis      | `6379` | No password                      |
| Backend    | `8080` | Go API server                    |

The backend auto-runs database migrations on startup.

### 3. Sync blog posts

Pull markdown posts from the GitLab repo into the local database:

```bash
curl -X POST http://localhost:8080/api/sync \
  -H "X-API-Key: <your SYNC_API_KEY from .env>"
```

You should see a response like:

```json
{"synced":97,"created":97,"updated":0,"deleted":0}
```

If Medium or Substack credentials are set, the same response includes `medium` and/or `substack` objects with `created`, `updated`, `skipped`, and `failed` counts.

Re-run this command anytime you want to pull the latest posts.

### 4. Start the frontend

```bash
cd web
pnpm install
pnpm dev
```

Open <http://localhost:4321>. The frontend fetches data from the backend at `http://localhost:8080`.

### Verify everything works

- **Blog listing**: <http://localhost:4321/blog>
- **Health check**: <http://localhost:8080/api/health>
- **API posts**: <http://localhost:8080/api/posts>
- **AI markdown**: see [Testing AI / ChatGPT access](#testing-ai--chatgpt-access)

### Tests

From `web/`:

```bash
pnpm test        # unit tests (node:test)
pnpm test:e2e    # Playwright against a mock API: builds, previews on :4321, runs the suites
```

`test:e2e` needs Playwright's browsers (`npx playwright install chromium webkit`). It runs three suites against 14 mock posts.

- `home.mjs`: the home page and the 404 page.
- `blog.mjs`: search and typos, pills, infinite scroll, failures and retries, the `?tag=` redirect, tag pages and the no-JS "Older posts" link.
- `post.mjs`: the contents list, share, resume, tables and code at 320px, and previous and next at both ends.

Each suite runs at 17 sizes in Chromium and 7 in WebKit, in both themes. The layout checks cover sideways scroll, clipped text, tap targets, keyboard focus, no-JS, reduced motion and console errors. Each suite ends with `NO ISSUES` when all is well. Options are in [`web/tests/e2e/README.md`](web/tests/e2e/README.md). CI runs `pnpm test` only.

To view the prototype, open `prototype/index.html` in a browser. It needs no build.

### Stopping

```bash
docker compose -f docker-compose.local.yml down     # stop and remove containers
docker compose -f docker-compose.local.yml down -v   # also delete database volume
```

### Production (Docker)

The production `docker-compose.yml` runs only the backend (PostgreSQL and Redis are external services). Caddy handles reverse proxy and TLS:

```bash
docker compose up -d
```

## Testing AI / ChatGPT access

The public site serves markdown that ChatGPT, Claude, and similar agents can read without scraping HTML.

| URL | What you should see |
| --- | --- |
| `/llms.txt` | Markdown index of the homepage and every published post |
| `/llms-full.txt` | Homepage plus every post body in one file |
| `/index.md` | Homepage as markdown |
| `/blog.md` | Blog index as markdown |
| `/blog/<slug>.md` | Original post markdown, including YAML frontmatter |
| `/robots.txt` | Allows GPTBot / ChatGPT-User and points at `/llms.txt` |

The same HTML URLs also return markdown when the client sends `Accept: text/markdown` or a known AI user-agent (`ChatGPT-User`, `GPTBot`, `OAI-SearchBot`, and similar). Normal browsers still get HTML. The homepage is prerendered, so agents should use `/index.md` (linked from `/llms.txt`) rather than negotiating `/`. Agent-facing files (`/llms.txt`, `/llms-full.txt`, and `.md` pages) are served as `text/plain` by default because ChatGPT's fetcher returns `400 Unsupported content-type: text/markdown`. Send `Accept: text/markdown` if you want that Content-Type.

The API has the same post source:

```bash
curl -H "Accept: text/markdown" "http://localhost:8080/api/posts/<slug>"
curl "http://localhost:8080/api/posts/<slug>?format=md"
```

A valid post body starts with YAML frontmatter (`---`, `title:`, `slug:`) then the markdown article. JSON responses include the same source in `contentMd`.

### Check it locally

With the frontend on `:4321` and backend on `:8080`:

```bash
./scripts/check-ai-content.sh http://localhost:4321 http://localhost:8080
```

Or open these in a browser and confirm they render as text, not the styled site:

- <http://localhost:4321/llms.txt>
- <http://localhost:4321/index.md>
- <http://localhost:4321/blog.md>
- <http://localhost:4321/blog/<slug>.md>

Against production:

```bash
./scripts/check-ai-content.sh https://shashwatdixit.com https://api.shashwatdixit.com
```

### See it in ChatGPT

GPTBot indexing can take days. You do not have to wait to verify the format:

1. Open [ChatGPT](https://chatgpt.com) with **web search / browsing on**.
2. Paste:

   ```
   Read https://shashwatdixit.com/llms.txt and list every page.
   Then open one .md blog URL from that file and quote the first heading
   and the YAML title/slug. Tell me if the body is markdown or HTML.
   ```

3. You should get citations to `/llms.txt` and a `.md` post, with a quoted markdown heading — not a dump of navigation HTML.
4. Follow up with `What does Shashwat Dixit work on?` and check that the answer matches `/index.md` (Interview Kickstart, Instahyre, projects).

You can also paste the raw `/llms.txt` or `/blog/<slug>.md` body into ChatGPT if search cannot fetch the URL yet. The file you pasted is exactly what an agent receives.

## Analytics (PostHog)

PostHog (US cloud) records visits on `shashwatdixit.com`. Every visitor starts cookieless. A small banner asks before PostHog sets a cookie.

**Loading**

- `web/src/components/site/Analytics.astro` loads PostHog when the browser is idle after `DOMContentLoaded`.
- It starts only on the hosts in `CONFIG.analytics.hosts` (`shashwatdixit.com`, `www.shashwatdixit.com`). Local and preview runs send nothing.
- The public `phc_` project key is committed in `web/src/data/config.ts`. `PUBLIC_POSTHOG_KEY` overrides it, and `PUBLIC_POSTHOG_KEY=off` builds the site without PostHog.

**Consent**

- PostHog starts with `cookieless_mode: "on_reject"` and `opt_out_capturing_by_default: true`. A visitor who has not answered sends cookieless events: no cookie, no storage, no location.
- The banner (`ConsentBanner.astro`) asks "Can I set a cookie to remember you and record your visit?"
  - "Allow" turns on the cookie and session replay, with inputs masked.
  - "No thanks" keeps the visitor cookieless.
  - The "Cookie choice" link in the footer opens the banner again.

**What is captured**

- Pageviews, page leave with scroll depth, autocapture, heatmaps, dead clicks, web vitals and exceptions.
- Custom events go through `track()` in `web/src/lib/analytics.ts`. Today the theme key sends `theme_changed`.

**Proxy**

Caddy proxies PostHog at `/sd-relay`, so ad blockers do not drop the events. `/sd-relay/static*` and `/sd-relay/array*` go to `us-assets.i.posthog.com`, and the rest of `/sd-relay*` goes to `us.i.posthog.com`. There is no `PUBLIC_POSTHOG_HOST`, so no build can skip the proxy.

Caddy reads its config only when it starts. `scripts/compose-up-production.sh` recreates the Caddy container when the `Caddyfile` differs from the running copy, after `caddy validate` passes. A broken `Caddyfile` stops the deploy, and the running Caddy keeps serving. After a deploy, the workflow warns if `/sd-relay/static/array.js` does not load.

**Owner switch**

Open any page with `?notrack=1` to stop PostHog on that browser. `?notrack=0` turns it back on. The choice is stored in `localStorage["sd-notrack"]`.

**PostHog project settings**

These live in the PostHog UI, not in this repository:

| Setting | Value | Why |
| --- | --- | --- |
| Web analytics → Enable cookieless tracking | On | Without it, PostHog drops every event from visitors who have not clicked "Allow" |
| Web analytics → Authorized URLs | `https://shashwatdixit.com` | Toolbar and heatmaps |
| Session replay, heatmaps, web vitals and exception autocapture | On | The features `Analytics.astro` turns on |

**Tests**

`web/tests/e2e/analytics.mjs` runs with the other e2e suites, on a second build with a fake key. `posthog-route.mjs` stands in for the `/sd-relay` proxy and records the events. It covers the banner at 17 sizes, and the cookieless, Allow, No thanks, reopen, `?notrack`, blocked-SDK and theme-event cases.

## Publishing Workflow

1. Write markdown in GitLab repo (`status: writing`)
2. When ready: set `status: published`, set `date`, commit and push
3. Tuesday 9 AM IST: GitHub Actions triggers `POST /api/sync`
4. Backend syncs: pulls repo, parses, upserts DB, flushes Redis cache, cross-posts published articles when Medium/Substack are configured
5. Blog is live immediately (Astro SSR fetches fresh data)

## Deployment

```
┌─────────────────────────────────────────────────┐
│                   VPS / Cloud                    │
│                                                  │
│  Caddy (reverse proxy, auto-TLS)                 │
│    ├─ shashwatdixit.com     → Astro (:4321)      │
│    └─ api.shashwatdixit.com → Go backend (:8080) │
│                                                  │
│  PostgreSQL (:5432)                              │
│  Redis (:6379)                                   │
│                                                  │
│  All services via docker-compose                 │
└─────────────────────────────────────────────────┘
```

### GitHub Actions (push to `main`)

Pushes to `main` run `.github/workflows/deploy.yml`. After tests pass, GitHub Actions SSHs into the existing EC2 host and runs the same commands you run by hand:

```bash
cd ~/portfolio
git pull origin main
bash scripts/compose-up-production.sh
```

That script frees unused Docker images and BuildKit cache **before** rebuilding. Pruning only after `compose up --build` is too late if the disk is already full — the frontend image unpack then fails with `no space left on device`.

No new AWS services, no container registry, and no extra instance. App images still build on the EC2 box you already pay for. GitHub Actions minutes are free on this public repository.

Then it hits `GET /api/health` and triggers `POST /api/sync`. A weekly scheduled run (Tuesday 9:00 AM IST) only syncs blog content. You can also run the workflow from the Actions tab.

These values are **not in this repository**. They come from the SSH login you already use, or you create them once.

| Name | Where it lives | Required? |
| --- | --- | --- |
| `DEPLOY_USER` | The user in `ssh USER@HOST` (often `ubuntu` or `ec2-user`) | Yes — GitHub **variable** |
| `DEPLOY_HOST` | The host in `ssh USER@HOST`, or EC2 → Instances → Public IPv4 | Yes — GitHub **variable** |
| `SSH_PRIVATE_KEY` | A new deploy key you generate (not something AWS emails you) | Yes — GitHub **secret** |
| `SSH_KNOWN_HOSTS` | Output of `ssh-keyscan -H HOST` | No — the workflow scans if omitted |
| `SYNC_API_KEY` | `SYNC_API_KEY=...` in `~/portfolio/.env` on the server | No — deploy still runs; blog sync is skipped |
| `ASTRO_KEY` | Output of `pnpm astro create-key`. Put it in `~/portfolio/.env` on the server, a GitHub **secret**, or both | No — without it, pages opened before a deploy show the fallback line instead of the latest posts |

The workflow passes the `ASTRO_KEY` secret to the build only when it is set, so the value in the server's `.env` stays in use otherwise.

Add them under **Settings → Secrets and variables → Actions**. Put `DEPLOY_USER` and `DEPLOY_HOST` on the **Variables** tab (they are not secret). Put keys on the **Secrets** tab.

#### If GitLab CI already deployed this site

GitLab CI no longer runs: the GitLab project is now a mirror with CI turned off. Its old variables are still there. Open the GitLab project → **Settings → CI/CD → Variables**. Copy `SSH_PRIVATE_KEY`, `DEPLOY_USER`, `DEPLOY_HOST`, and `SYNC_API_KEY` into GitHub. You can skip `SSH_KNOWN_HOSTS`.

#### If you do not have the PC you SSH from

Yes — generate a **fresh** deploy key. You do not need the old laptop or the old key. Do this in the AWS browser so the public half is installed on the instance immediately:

1. AWS Console → **EC2 → Instances** → select the portfolio box → **Connect** → **EC2 Instance Connect** → Connect. (Session Manager works too if you use it.)
2. In that browser terminal, paste:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f /tmp/github-deploy -N ""
mkdir -p ~/.ssh && chmod 700 ~/.ssh
cat /tmp/github-deploy.pub >> ~/.ssh/authorized_keys
chmod 600 ~/.ssh/authorized_keys
echo "----- copy everything below into GitHub secret SSH_PRIVATE_KEY -----"
cat /tmp/github-deploy
echo "----- end of key -----"
rm -f /tmp/github-deploy /tmp/github-deploy.pub
```

3. Copy the block including `BEGIN OPENSSH PRIVATE KEY` / `END OPENSSH PRIVATE KEY` (or `BEGIN`/`END RSA`). GitHub → **Settings → Secrets and variables → Actions → Secrets** → New → name `SSH_PRIVATE_KEY` → paste → Save.
4. On the same instance, note the user (`whoami`, usually `ubuntu`) and the public IP from the EC2 page. Add those as GitHub **variables** `DEPLOY_USER` and `DEPLOY_HOST`.

Creating a new key pair under EC2 → **Key pairs** is not enough: that file is only attached when an instance is launched, not added to a box that is already running.

Do not commit the private key or paste it into chat. After you save it in GitHub, you can close the Instance Connect tab.

#### If you only SSH in by hand (from a laptop)

On your laptop, run the helper with the same `user@host` you already type:

```bash
./scripts/setup-github-deploy.sh ubuntu@YOUR_EC2_HOST
```

That creates `~/.ssh/portfolio-github-deploy`, installs the public half on the instance, and prints what to paste into GitHub. Manual equivalent:

```bash
ssh-keygen -t ed25519 -C "github-actions-deploy" -f ~/.ssh/portfolio-github-deploy -N ""
ssh-copy-id -i ~/.ssh/portfolio-github-deploy.pub ubuntu@YOUR_EC2_HOST
cat ~/.ssh/portfolio-github-deploy   # paste the full PEM, including BEGIN/END lines, as SSH_PRIVATE_KEY
```

Use the **private** key (`portfolio-github-deploy`), not the `.pub` file. Do not commit it or paste it into chat.

Forgot the host? AWS Console → **EC2 → Instances** → select the box → **Public IPv4 address** (or the Elastic IP). Forgot the user? Ubuntu AMIs use `ubuntu`; Amazon Linux uses `ec2-user`.

Forgot `SYNC_API_KEY`? After you can SSH in:

```bash
grep SYNC_API_KEY ~/portfolio/.env
```

The EC2 security group must allow inbound **TCP 22** from the internet (or at least from GitHub). If SSH is locked to your home IP only, GitHub Actions cannot connect.

The clone on the box should already be at `~/portfolio` with Docker Compose and a working `.env`. Leave the GitHub `production` environment without required reviewers so deploys stay automatic.

### Mirror to GitLab

`.github/workflows/mirror-gitlab.yml` keeps `gitlab.com/shashwat-dixit/portfolio` an exact copy of this repo. GitHub is the canonical repo. CI and deploys run only on GitHub, and GitLab CI is turned off on the mirror, so `.gitlab-ci.yml` does not run there.

- **When it runs:** on every push to any branch or tag, when a branch or tag is deleted, once a day at 02:17 UTC, and on demand from the Actions tab.
- **What it pushes:** every branch and tag, with `--prune`. A branch deleted on GitHub is deleted on GitLab. Each run pushes every ref, so a push from a branch that does not have the workflow yet is caught by the next run.
- **Auth:** a GitLab deploy key with write access ("GitHub Actions mirror (write)" on the GitLab project). Its private key is the `GITLAB_MIRROR_SSH_KEY` repo secret. The gitlab.com host keys are pinned in the workflow.
- `main` on GitLab allows force pushes, so the mirror can always match GitHub.

This repository mirror is separate from the blog content: the posts live in their own GitLab repo (`GITLAB_REPO`), which the backend syncs.

## TODO

### Portfolio (manual data)

- [ ] Avatar image — add photo as `web/public/picofme.png`
- [ ] OG image — add or generate `web/public/og_image.png`
- [ ] GitHub profile URL — update in `resume.ts` → `contact.social.GitHub.url`
- [ ] LinkedIn profile URL — update in `resume.ts` → `contact.social.LinkedIn.url`
- [ ] Twitter/X handle — if applicable, update in `resume.ts` and `config.ts`
- [ ] Personal domain — update `url` in `resume.ts` and `site.url` in `config.ts`
- [ ] Project live URLs — Jamin and Zort in `resume.ts` → `projects[].href`
- [ ] Project source code URLs — GitHub repos in `resume.ts` → `projects[].links[]`
- [ ] Project images — add to `web/public/`, reference in `resume.ts`
- [ ] Company logos — replace favicon-based logos for Instahyre and Pummyz Foods
- [ ] Photo gallery — add photos to `web/public/photos/`, enable section in `resume.ts`

### Backend

- [x] Config loader — env vars for PG, Redis, GitLab token, API key, port
- [x] PostgreSQL connection pool (pgx)
- [x] Redis client (go-redis)
- [x] Database migrations runner
- [x] Post repository — CRUD + list with tag filter + pagination
- [x] Tag repository — CRUD + counts
- [x] Markdown service — frontmatter parsing (go-yaml) + goldmark HTML rendering
- [x] Sync service — git clone/pull, walk .md files, diff + upsert
- [x] Cross-post to Medium and Substack after sync (optional credentials)
- [x] POST /api/sync handler (API key protected)
- [x] GET /api/posts handler (pagination, tag filter)
- [x] GET /api/posts/:slug handler
- [x] GET /api/tags handler
- [x] GET /api/feed.xml handler (RSS 2.0)
- [x] GET /api/health handler
- [x] Redis cache-aside middleware (blog:* keys, 7-day TTL)
- [x] CORS middleware
- [x] HTTP cache headers (Cache-Control, ETag)
- [x] Dockerfile
- [x] .env.example

### Frontend

- [x] Switch Astro to hybrid output + Node adapter
- [x] Add `api.baseUrl` to `web/src/data/config.ts`
- [x] `web/src/lib/api.ts` — typed fetch wrapper for Go backend
- [x] Rewrite `blog/index.astro` to fetch from API instead of content collections
- [x] Rewrite `blog/[slug].astro` to fetch from API
- [x] Add `blog/tag/[tag].astro` — tag-filtered listing
- [x] `BlogSearch.tsx` — Fuse.js client-side fuzzy search on blog list
- [x] `TagList.tsx` — tag chips with filter links
- [x] `ReadingProgress.tsx` — progress bar at top of post
- [x] `useReadingProgress.ts` — localStorage scroll position hook
- [x] Remove placeholder .mdx blog posts from `src/content/blog/`
- [x] Remove `content.config.ts` (content collections no longer needed)
- [x] Convert project grid into carousel
- [x] Replace project carousel with a numbered case-study list
- [x] Remove the achievements section instead use that timeline to show the current work experience
- [x] Display Draft Blogs as Coming Soon
- [X] Render the headings and subheading as a table of content on the left side
- [x] Rebuild the blog index, tag, post and 404 pages on the new design
- [x] Remove React, Tailwind, shadcn and the old layout (25 packages)

### Misc

- [x] Integrate Posthog for analytics
- [ ] Add a newsletter functionality
- [x] Cross-post to Medium (REST API integration in sync service)
- [x] Cross-post to Substack (RSS feed import or API when available)
- [X] Cache the landing page and utilize bf cache when navigating back from blog
- [x] Fix the click on dark mode button
- [x] Serve markdown / llms.txt so ChatGPT and other agents can read the site

### DevOps

- [x] `docker-compose.yml` — Go backend, Astro, PostgreSQL, Redis
- [x] Caddy / Nginx reverse proxy config
- [x] Option To Trigger Deploy and Trigger Gitlab Repo Pull (via POST /api/sync + GitHub Actions)
- [x] Cron job for weekly sync (GitHub Actions schedule)
- [x] CI/CD pipeline (GitHub Actions on `main`)
- [x] Mirror every branch and tag to GitLab (`mirror-gitlab.yml`). GitLab CI is off on the mirror
