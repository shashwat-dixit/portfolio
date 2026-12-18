# Design: shashwatdixit.com

The design system for the site. Every new page and component follows these rules.

- Reference implementation: `prototype/index.html` (home), `prototype/blog.html` and `prototype/post.html` (blog), with `prototype/tokens.css`, `prototype/base.css`, `prototype/style.css`.
- Site implementation: `web/src/styles/site/` (tokens, base, site CSS), `web/src/components/site/`, `web/src/layouts/SiteLayout.astro`.

## Voice

- Write in the first person, plainly. One idea per sentence.
- Show what was shipped and the number it moved. Do not use labels like "passionate" or "results-driven".
- The hero has two sentences. The second sentence is hidden on phones.
- Run new copy through the `unslop` rules. Keep the user's own words where the user chose them (for example "high agency").

## Colour

All colours are OKLCH tokens in `tokens.css`. There are two palettes. Nothing else may add a colour.

- Warm (light, default when the system is light): paper `oklch(96.5% 0.012 85)`, ink (deep navy) `oklch(24% 0.04 265)`, accent (vermilion) `oklch(64% 0.19 38)`, figure `oklch(58% 0.19 38)`.
- Night (dark): paper `oklch(18% 0.015 265)`, ink `oklch(95% 0.01 90)`, accent (lime) `oklch(87% 0.17 125)`.
- Roles:
  - `--color-paper`, `-2`, `-3`: page background, tinted section background (skills), hairlines.
  - `--color-ink`, `-2`, `--color-muted`: text at three strengths.
  - `--color-rule`: box borders and the 2px rules.
  - `--color-band`, `--color-on-band`, `--color-on-band-muted`: dark boxes and the footer.
  - `--color-accent`: underlines, the primary footer key, logo tint on dark boxes.
  - `--color-figure`: the four big numbers and list counters on light boxes.
  - `--color-shadow`, `--color-sheen`, `--color-btn-hi`: button depth only.
- Night swaps the values. Components use roles only, so they need no night rules (the photo blend is the one exception).

## Type

- One family: Libre Franklin 400, 700, 800. Self-hosted through `@fontsource/libre-franklin`.
- Display: weight 800, tracking `-0.035em` to `-0.05em`, line-height 0.92 to 1.06.
- Hero name: `clamp(3rem, 11.5vw, 10.35rem)` on desktop, `15vw` up to 960px, `18.5vw` up to 640px.
- Section heads: `--text-section`. Box words (Bengaluru, NMIT): `clamp(2rem, 3.2vw, 3rem)`. Lead company name: `clamp(2.75rem, 5.6vw, 5.25rem)`.
- Body 16px, line-height 1.55. Labels (dt, group names): 14px, muted. Headings are sentence case. No all-caps labels.
- Numbers use `font-variant-numeric: tabular-nums`.
- Post dates are midnight UTC in the API (`"2026-01-05T00:00:00Z"`). Format every post date with `timeZone: "UTC"` (or from the `YYYY-MM-DD` part), in the prototype and in the port, so one post never shows two dates.

## Space and shape

- Spacing scale (4px steps): `--space-3xs` 2 · `2xs` 4 · `xs` 8 · `sm` 12 · `md` 16 · `lg` 24 · `xl` 40 · `2xl` 64 · `3xl` 96 · `4xl` 144. Use only these.
- Container 1440px. Gutter 64px, 24px up to 960px, 16px up to 640px.
- Radius: boxes 18px, buttons 12px, pills 999px. Rules: 2px bars, 1px hairlines.

## Components

- **Boxes with shared rules** (`.cells`, `.stackgrid`): a grid with a 2px gap over the rule colour, one rounded outer border. Boxes never have their own borders.
- **Alternating dark boxes**: in the skills grid, dark boxes form a checkerboard at every column count. Three columns: boxes 1, 3, 5. Two columns: 1, 4, 5. One column: odd boxes. A box is dark through the `--dk` flag and `color-mix`, not through extra classes.
- **Buttons are keys**: a 2px border, a solid "edge" shadow under the key (`--btn-depth` 4px, 3px for small keys), a soft drop shadow. Hover lifts 2px. Press sinks the key into its edge in 120ms. The ink key sweeps a sheen on hover. Minimum height 52px (44px small). Only one filled key per view. Reduced motion removes the movement.
- **Nav pill**: centred, sticky, translucent paper with blur. Links: Work, Projects, Blog. On blog pages a Home link comes first, so the reader can get back to the home page; on narrow phones it may be an icon with the label "Home". A dark marker slides to the hovered link with a 380ms transform. The three links have equal width, so the marker never changes width.
- **Nav fold**: after 80px of scroll the nav folds into a round back-to-top key (it unfolds under 40px). On desktop the key sits centred in the free right margin. Up to 960px the bar becomes a solid strip with the theme key on the left and the back-to-top key on the right, because the margin is too narrow.
- **Theme key**: a sun in Warm, a moon in Night. The icons rotate and cross-fade. The new theme grows as a circle from the key (View Transitions API, 700ms). Desktop: a floating key bottom right, centred in the margin. Up to 960px: in the nav pill and on the folded strip.
- **Standalone link**: one continuous 2px accent bar under the text and the arrow (a background on an inner span). Hover makes the bar 4px. Nothing moves.
- **Numbered list** (`.shipped`): two-digit counters in the figure colour, hairline separators.
- **Logos**: one inline SVG sprite, single colour (`currentColor`). Simple Icons where they exist; drawn glyphs for SQL, RAG, Langfuse, Pinecone, mem0, Affirm.
- **Cookie banner**: a paper card with a 2px rule border, an 18px radius and the theme key's edge shadow. Small text, then two small outline keys, "Allow" and "No thanks". Neither key is filled, because the hero already has the one filled key. Above 640px it sits bottom right on the content edge, clear of the hero keys and of the floating theme key in the margin. Up to 640px it spans the width at the bottom and appears only after the hero keys scroll away. It shows only on a first visit and when PostHog has loaded. A "Cookie choice" text link in the footer opens it again.
- **Tap targets**: every standalone link and key is at least 44px tall.

## Page structure (home)

1. Nav pill.
2. Hero: "Hi, I'm Shashwat.", one lead paragraph, keys Email me and Blogs.
3. About grid: Interview Kickstart (dark, 8 columns, top 5 shipped items, link to the full list) + photo (4 columns, hidden up to 640px); Bengaluru, NMIT and IEEE stacked in 4 columns beside Instahyre (8 columns, 4 shipped items). Up to 960px: photo + Bengaluru, Instahyre, NMIT + IEEE. The next 5 IK items are in Where I've worked, so the two lists do not repeat.
4. Statement: "I care about systems that scale and developer experience that doesn't suck."
5. Four numbers I moved, all from Interview Kickstart: 97%, 19k, ~4s, 7ms. Each box says where the number was measured, and links to its post where one exists.
6. Where I've worked: all shipped points visible, no toggles.
7. Projects.
8. Latest posts from the backend: up to six posts from a server island, with All posts beside the heading. The heading does not name a count.
9. What I work with: 3 × 2 boxes. Languages, Frameworks and runtimes, Data and search, Infrastructure, Payments, AI and LLMs.
10. Footer: "Have something in mind?", a line, Email me and Book a call keys, GitHub, LinkedIn and X pills.

## Responsive rules

- Above 960px: the full layout and floating keys.
- 641 to 960px: two-column grids, the hero starts high (no full-height centring), the toolbar strip on fold.
- Up to 640px: one column, the photo is hidden, the second hero sentence is hidden, the blog list has no box, All posts sits beside its heading, hero keys share the width.
- Landscape phones (844 × 390, 932 × 430) follow the 960px rules.

## Motion and accessibility

- No page-load animations. Motion is for feedback only: keys, the nav marker, the fold, the theme circle.
- `prefers-reduced-motion`: all transitions go to 0.01ms and the theme changes at once.
- Without JavaScript: the nav stays open, the floating keys, the toggles, the cookie banner and its footer link are hidden, and everything else works.
- Contrast passes AA in both palettes. Focus rings are 3px in `--color-focus`. Hidden controls are `inert`.

## Blog pages

### Blog index
- The same nav and footer as the home page. "Blog" is the active nav link, and the nav marker rests on it.
- A heading, then a search box and tag pills (All, then each tag with its post count). A tag with no published post has no pill.
- Post rows look like the home page rows: date, title, description, reading time. Drafts are not shown.
- Infinite scroll: near the end of the list, 3 skeleton rows appear, then the next posts. At the end, one line: "That is every post." If a load fails: "Couldn't load more posts" and a Try again key.
- Search is fuzzy (it forgives small typos) and filters as you type, with no artificial delay. Skeleton rows show only while the post list is still loading. No match: one line and a Clear key. Search unavailable: one line and a Try again key. The pills stay, because they are links to each tag's page.
- While a search or a tag is active, scrolling does not load more posts. The matches come from the full list. Clearing the filter brings back the list as it was.

### Blog post
- A reading-progress bar at the top: 2px, accent colour. The page remembers where the reader stopped and returns there, unless the link points to a heading.
- Header: title, date, reading time, tags.
- Right column from 1100px: a small "Topics" label, the post's tag pills, a 2px rule, then the contents list with the current heading marked. The column is sticky. Under 1100px, a collapsible "On this page" block above the body.
- Prose: measure about 68ch. Inline code on paper-2, blockquotes with a 2px accent rule. Headings, lists and tables use the same type scale as the home page.
- Code: a syntax theme for each palette. Warm: a light code surface with ink-family text and vermilion and navy accents. Night: a dark surface with lime and cool accents. Every token colour passes 4.5:1 against its surface. The colours hang on the chroma class names that the backend writes (`k`, `kt`, `nf`, `s`, `c`, `m`, `o`, `p` and so on). Code uses the system monospace font, the one second family on the site.
- Share: a "Copy link" key that reads "Copied" for 2 seconds, plus X and LinkedIn links. On phones, one Share key opens the native share sheet; if the sheet fails, it falls back to Copy link. If the clipboard is blocked, the URL shows in a selected text field.
- The previous and next posts at the end, as two boxes with shared rules.

### Skeletons
- Same height as the real rows. Bars on `--color-paper-2` with a slow shimmer; no shimmer with reduced motion.
- Use skeletons only where data arrives after the page: more posts on scroll, the search list, the latest posts on the home page. Never as a page-load effect.
- Dates show in UTC, so a post never shows two different dates.
