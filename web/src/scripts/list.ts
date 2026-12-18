// The blog list (/blog and /blog/tag/{slug}): infinite scroll, fuzzy search and the in-place tag filter.
// Page 1 and the pills are already in the HTML, so everything here is an enhancement. Reference: prototype/blog.js.
import type Fuse from "fuse.js";
import type { PostSummary } from "../lib/api";
import { formatMonthYear, isoDate } from "../lib/dates";
import { slugify } from "../lib/tags";

type FullState = "idle" | "loading" | "ready" | "error";
interface ListResponse {
  posts: PostSummary[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

const FULL_LIMIT = 100;
const SKELETON_ROWS = 3;
const REQUEST_TIMEOUT_MS = 10000;

const esc = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

// A row, as PostRows.astro renders it. Dates use the shared UTC formatter, so they match the server rows.
const rowHtml = (p: PostSummary): string =>
  `<li><a class="index__row" href="/blog/${encodeURIComponent(p.slug)}" data-slug="${esc(p.slug)}">` +
  `<time class="index__date num" datetime="${isoDate(p.date)}">${formatMonthYear(p.date)}</time>` +
  `<span class="index__title">${esc(p.title)}</span>` +
  `<span class="index__line">${esc(p.description)}</span>` +
  `<span class="index__len">${p.readingTime} min</span></a></li>`;

const skelHtml = (n: number, more = false): string =>
  Array.from(
    { length: n },
    () =>
      `<li class="skel"${more ? " data-more" : ""} aria-hidden="true"><div class="index__row">` +
      '<span class="index__date"><span class="skel__bar skel__bar--date"></span></span>' +
      '<span class="index__title"><span class="skel__bar"></span><span class="skel__bar skel__bar--short"></span></span>' +
      '<span class="index__line"><span class="skel__bar"></span><span class="skel__bar"></span><span class="skel__bar skel__bar--short"></span></span>' +
      '<span class="index__len"><span class="skel__bar skel__bar--len"></span></span>' +
      "</div></li>",
  ).join("");

// The raw slug, from data-slug. Decoding the href would throw on a slug with a literal "%".
const slugOfRow = (li: Element): string | null => li.querySelector<HTMLElement>("a[data-slug]")?.dataset.slug ?? null;

function init(list: HTMLElement): void {
  const q = document.querySelector<HTMLInputElement>("#q");
  const pills = document.querySelector<HTMLElement>("#pills");
  const status = document.querySelector<HTMLElement>("#status");
  const notice = document.querySelector<HTMLElement>("#notice");
  const end = document.querySelector<HTMLElement>("#end");
  const loadError = document.querySelector<HTMLElement>("#loaderror");
  const retry = document.querySelector<HTMLElement>("#retry");
  const sentinel = document.querySelector<HTMLElement>("#sentinel");
  if (!q || !status || !notice || !end || !loadError || !retry || !sentinel) return;

  const api = (list.dataset.api ?? "").replace(/\/$/, "");
  const limit = Number(list.dataset.limit) || 10;
  const tagPage = list.dataset.tag ?? ""; // the tag page's own slug; "" on /blog
  let nextPage = (Number(list.dataset.page) || 1) + 1;
  let done = nextPage > (Number(list.dataset.totalPages) || 1);

  // The paged list as the reader has it: the server rows plus every page loaded since. Clearing a filter restores it.
  const pagedRows: string[] = [...list.children].map((li) => li.outerHTML);
  const known = new Set<string>([...list.children].map(slugOfRow).filter((s): s is string => !!s));
  let view: "paged" | "filtered" = "paged";
  let loading = false;
  let loadFailed = false;

  let full: PostSummary[] = [];
  let fuse: Fuse<PostSummary> | null = null;
  let fullState: FullState = "idle";
  let tagFilter = ""; // /blog only: the pill filtering in place

  const filterActive = (): boolean => q.value.trim() !== "" || tagFilter !== "";

  const url = (page: number, size: number): string =>
    `${api}/api/posts?page=${page}&limit=${size}${tagPage ? `&tag=${encodeURIComponent(tagPage)}` : ""}`;
  const getJson = async (u: string): Promise<ListResponse> => {
    const res = await fetch(u, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    if (!res.ok) throw new Error(`API error ${res.status}`);
    return (await res.json()) as ListResponse;
  };

  /* ---------- small view helpers ---------- */
  const setNotice = (text: string | null, action?: { label: string; act: string }): void => {
    notice.replaceChildren();
    notice.hidden = !text;
    if (!text) return;
    const p = document.createElement("p");
    p.className = "notice__text";
    p.textContent = text;
    notice.append(p);
    if (action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn--sm";
      b.dataset.act = action.act;
      b.textContent = action.label;
      notice.append(b);
    }
  };
  const showMore = (state: "sentinel" | "end" | "error" | "none"): void => {
    end.hidden = state !== "end";
    loadError.hidden = state !== "error";
    sentinel.hidden = state !== "sentinel";
  };
  const updatePills = (): void => {
    pills?.querySelectorAll<HTMLElement>("a[data-tag]").forEach((a) => {
      if ((a.dataset.tag ?? "") === tagFilter) a.setAttribute("aria-current", tagFilter ? "true" : "page");
      else a.removeAttribute("aria-current");
    });
  };
  const pillName = (slug: string): string => {
    const a = [...(pills?.querySelectorAll<HTMLElement>("a[data-tag]") ?? [])].find((x) => x.dataset.tag === slug);
    return (a?.firstChild?.textContent ?? slug).trim();
  };

  /* ---------- the full list, fetched once (search and pill filters) ---------- */
  const ensureFull = (): void => {
    if (fullState !== "idle") return;
    fullState = "loading";
    const fetchAll = async (): Promise<PostSummary[]> => {
      const all: PostSummary[] = [];
      for (let page = 1, pages = 1; page <= pages; page++) {
        const data = await getJson(url(page, FULL_LIMIT));
        all.push(...data.posts.filter((p) => p.status !== "draft"));
        pages = data.pagination.totalPages;
      }
      return all;
    };
    // fuse.js loads beside the list, so it is ready when the posts arrive
    Promise.all([fetchAll(), import("fuse.js")])
      .then(
        ([all, mod]) => {
          full = all;
          // The old BlogSearch.tsx keys, plus ignoreLocation: by default Fuse penalises a match far from the
          // start of the text, so "djnago" missed "Optimizing Django ORM Queries". With ignoreLocation,
          // 0.35 lets one-swap typos match ("djnago", "celrey") without unrelated words matching ("payments").
          fuse = new mod.default(all, {
            keys: [
              { name: "title", weight: 0.4 },
              { name: "description", weight: 0.3 },
              { name: "tags", weight: 0.3 },
            ],
            threshold: 0.35,
            ignoreLocation: true,
            includeScore: true,
          });
          fullState = "ready";
        },
        () => {
          fullState = "error";
          q.value = "";
          tagFilter = "";
          updatePills();
        },
      )
      .then(render);
  };

  const matches = (): PostSummary[] => {
    const query = q.value.trim();
    const inTag = (p: PostSummary): boolean => p.tags.some((t) => slugify(t) === tagFilter);
    const items = tagFilter ? full.filter(inTag) : full;
    if (!query || !fuse) return items;
    const hits = fuse.search(query).map((r) => r.item);
    return tagFilter ? hits.filter(inTag) : hits;
  };

  const render = (): void => {
    status.textContent = "";
    if (fullState === "error") {
      setNotice("Search is unavailable", { label: "Try again", act: "retry-search" });
      status.textContent = "Search is unavailable";
      q.disabled = true;
    } else {
      setNotice(null);
      q.disabled = false;
    }
    if (fullState === "error" || !filterActive()) {
      // the paged list, with every page loaded so far
      if (view !== "paged") {
        list.innerHTML = pagedRows.join("");
        view = "paged";
      }
      list.hidden = false;
      showMore(loadFailed ? "error" : done ? "end" : "sentinel");
      observe();
      return;
    }
    // a filter is on: no sentinel, the matches come from the full list
    view = "filtered";
    showMore("none");
    observe();
    if (fullState !== "ready") {
      list.hidden = false;
      list.innerHTML = skelHtml(SKELETON_ROWS);
      return;
    }
    const hits = matches();
    if (hits.length === 0) {
      list.hidden = true;
      const query = q.value.trim();
      const text = query
        ? `No posts match “${query}”${tagFilter ? ` in ${pillName(tagFilter)}` : ""}.`
        : `No posts tagged “${pillName(tagFilter)}”.`;
      setNotice(text, { label: "Clear", act: "clear" });
      status.textContent = text;
      return;
    }
    list.hidden = false;
    list.innerHTML = hits.map((p) => rowHtml(p)).join("");
    status.textContent = `${hits.length} ${hits.length === 1 ? "post" : "posts"}`;
  };

  /* ---------- infinite scroll ---------- */
  let io: IntersectionObserver | null = null;
  const observe = (): void => {
    if (!io) return;
    io.unobserve(sentinel);
    // observing again reports the current state, so a sentinel that is still in view loads the next page
    if (!filterActive() && !done && !loadFailed) io.observe(sentinel);
  };
  const loadMore = async (): Promise<void> => {
    if (loading || done || loadFailed || filterActive()) return;
    loading = true;
    list.insertAdjacentHTML("beforeend", skelHtml(SKELETON_ROWS, true));
    const dropSkeletons = (): void => list.querySelectorAll("[data-more]").forEach((s) => s.remove());
    try {
      const data = await getJson(url(nextPage, limit));
      // offset paging can repeat a row when a post is published between pages
      const fresh = data.posts.filter((p) => p.status !== "draft" && !known.has(p.slug));
      fresh.forEach((p) => known.add(p.slug));
      const rows = fresh.map((p) => rowHtml(p));
      pagedRows.push(...rows);
      nextPage += 1;
      done = data.posts.length === 0 || nextPage > data.pagination.totalPages;
      loading = false;
      if (view === "paged") {
        dropSkeletons();
        list.insertAdjacentHTML("beforeend", rows.join(""));
        showMore(done ? "end" : "sentinel");
      }
    } catch {
      loading = false;
      loadFailed = true;
      if (view === "paged") {
        dropSkeletons();
        showMore("error");
      }
    }
    observe();
  };
  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore();
      },
      { rootMargin: "300px 0px" },
    );
    // infinite scroll is armed, so the no-script "Older posts" link can go. Without an observer it stays.
    document.querySelector<HTMLElement>(".older-link")?.setAttribute("hidden", "");
  }
  retry.addEventListener("click", () => {
    loadFailed = false;
    showMore("sentinel");
    void loadMore();
  });

  /* ---------- events ---------- */
  q.addEventListener("focus", ensureFull);
  q.addEventListener("input", () => {
    ensureFull();
    render();
  });
  pills?.addEventListener("click", (e) => {
    const a = (e.target as Element).closest<HTMLAnchorElement>("a[data-tag]");
    if (!a) return;
    // tag pages and a failed search let the link navigate; so does a click that means "open in a new tab"
    if (tagPage || fullState === "error") return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    const t = a.dataset.tag ?? "";
    tagFilter = t === tagFilter ? "" : t; // the active pill, or All, clears
    if (tagFilter) ensureFull();
    updatePills();
    render();
    [...pills.querySelectorAll<HTMLElement>("a[data-tag]")].find((x) => (x.dataset.tag ?? "") === tagFilter)?.focus();
  });
  notice.addEventListener("click", (e) => {
    const act = (e.target as Element).closest<HTMLElement>("[data-act]")?.dataset.act;
    if (act === "clear") {
      q.value = "";
      tagFilter = "";
      updatePills();
      render();
      q.focus();
    } else if (act === "retry-search") {
      fullState = "idle";
      ensureFull();
      render();
      q.focus();
    }
  });

  /* ---------- start ---------- */
  // the server rows stay as they are; only arm the sentinel (and handle a search text the browser restored)
  if (q.value.trim()) {
    ensureFull();
    render();
  } else {
    showMore(done ? "end" : "sentinel");
    observe();
  }
}

const list = document.querySelector<HTMLElement>("#list");
if (list) init(list);
