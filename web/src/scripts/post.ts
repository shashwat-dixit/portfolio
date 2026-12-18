// Post page: reading bar, resume, the current heading in the contents list, share.
// The server renders everything else (header, topics, contents, previous and next).

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document): T | null => root.querySelector<T>(sel);

function init(): void {
  const article = $(".post");
  const prose = $("#prose");
  if (!article || !prose) return;
  const slug = article.dataset.slug ?? "";

  /* the reading bar: how far through the body the reader is */
  const bar = $("#progress");
  const setBar = (): void => {
    if (!bar) return;
    const r = prose.getBoundingClientRect();
    const span = r.height - innerHeight;
    const p = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : r.bottom <= innerHeight ? 1 : 0;
    bar.style.setProperty("--p", p.toFixed(4));
  };

  /* resume: the scroll position per post for 30 days, in the shape the old reading-progress hook wrote
     (localStorage["blog-read-progress"], keyed by slug), so saved positions survive the redesign */
  interface Entry {
    scrollPercent: number;
    lastPosition: number;
    contentHeight: number;
    lastRead: number;
  }
  const KEY = "blog-read-progress";
  const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
  const getStore = (): Record<string, Entry> => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) ?? "{}");
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  };
  const setStore = (s: Record<string, Entry>): void => {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch {
      // storage full or blocked: the position is simply not kept
    }
  };
  const store = getStore();
  const now = Date.now();
  for (const k of Object.keys(store)) {
    if (!store[k] || now - store[k].lastRead >= MAX_AGE) delete store[k];
  }
  setStore(store);
  const saved = store[slug];
  // a #heading link wins over the saved position
  if (!location.hash && saved && saved.lastPosition > 0 && saved.contentHeight > 0 && scrollY < 5) {
    const place = (): void => {
      const ratio = document.documentElement.scrollHeight / saved.contentHeight;
      scrollTo({ top: Math.round(saved.lastPosition * ratio), behavior: "instant" });
    };
    place();
    // images and fonts change the page height after this script runs: place again once they are in,
    // unless the reader has already started to move
    if (document.readyState !== "complete") {
      let moved = false;
      const stop = (): void => {
        moved = true;
      };
      for (const ev of ["wheel", "touchstart", "keydown", "pointerdown"]) addEventListener(ev, stop, { once: true, passive: true });
      addEventListener("load", () => {
        if (!moved) place();
      }, { once: true });
    }
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = (): void => {
    const s = getStore();
    const h = document.documentElement.scrollHeight;
    s[slug] = {
      scrollPercent: Math.round((scrollY / Math.max(1, h - innerHeight)) * 100),
      lastPosition: scrollY,
      contentHeight: h,
      lastRead: Date.now(),
    };
    setStore(s);
  };
  let pickHook = (): void => {};
  addEventListener(
    "scroll",
    () => {
      setBar();
      pickHook();
      clearTimeout(timer);
      timer = setTimeout(save, 300);
    },
    { passive: true },
  );
  addEventListener("resize", setBar);
  setBar();


  /* contents: open from 1100px, a collapsible block below it; the current heading is marked */
  const toc = $<HTMLDetailsElement>("#toc");
  if (toc) {
    const summary = toc.querySelector("summary");
    const wide = matchMedia("(min-width: 1100px)");
    const syncToc = (): void => {
      toc.open = wide.matches;
      if (summary) summary.tabIndex = wide.matches ? -1 : 0;
    };
    syncToc();
    wide.addEventListener("change", syncToc);
    toc.addEventListener("click", (e) => {
      if ((e.target as Element).closest("a") && !wide.matches) toc.open = false;
    });
    summary?.addEventListener("click", (e) => {
      if (wide.matches) e.preventDefault();
    });

    const links = [...toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
    const heads = links
      .map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1))))
      .filter((h): h is HTMLElement => !!h);
    let active: string | null = null;
    const mark = (id: string | null): void => {
      if (id === active) return;
      active = id;
      links.forEach((a) => {
        const on = decodeURIComponent(a.hash.slice(1)) === id;
        a.classList.toggle("is-active", on);
        if (on) a.setAttribute("aria-current", "location");
        else a.removeAttribute("aria-current");
      });
    };
    // the current heading is the last one that has reached the upper third of the window
    const pick = (): void => {
      const line = innerHeight * 0.35;
      let hit: HTMLElement | null = null;
      heads.forEach((h) => {
        if (h.getBoundingClientRect().top <= line) hit = h;
      });
      mark(hit ? (hit as HTMLElement).id : null);
    };
    if ("IntersectionObserver" in window) {
      // each heading crossing the band wakes the check
      const io = new IntersectionObserver(pick, { rootMargin: "0px 0px -65% 0px", threshold: [0, 1] });
      heads.forEach((h) => io.observe(h));
    }
    // a jump (a contents link, the resume) can skip a heading without any crossing, so the scroll also asks
    pickHook = pick;
    addEventListener("resize", pick);
    pick();
  }

  /* share: the canonical URL (no query). Phone: one Share key. Otherwise Copy link, plus the X and LinkedIn links. */
  const url = $<HTMLLinkElement>('link[rel="canonical"]')?.href || location.origin + location.pathname;
  const title = $(".post__title")?.textContent?.trim() ?? document.title;
  const nativeKey = $<HTMLButtonElement>("#share-native");
  const copyKey = $<HTMLButtonElement>("#share-copy");
  const xLink = $("#share-x");
  const liLink = $("#share-li");
  const field = $("#share-field");
  const fieldInput = $<HTMLInputElement>("#share-url");
  const live = $("#share-live");
  if (!nativeKey || !copyKey || !field || !fieldInput || !live) return;

  const phone = typeof navigator.share === "function" && matchMedia("(pointer: coarse)").matches;
  let resetTimer: ReturnType<typeof setTimeout> | undefined;
  const flash = (key: HTMLButtonElement, text: string): void => {
    if (!key.dataset.label) key.dataset.label = key.textContent ?? "";
    key.textContent = text;
    live.textContent = "Link copied";
    clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      key.textContent = key.dataset.label ?? "";
      live.textContent = "";
    }, 2000);
  };
  const copyLink = async (key: HTMLButtonElement): Promise<void> => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      field.hidden = true;
      flash(key, "Copied");
    } catch {
      // clipboard blocked: show the link in a selected field so the reader can copy it by hand
      fieldInput.value = url;
      field.hidden = false;
      fieldInput.focus();
      fieldInput.select();
    }
  };
  if (phone) {
    nativeKey.hidden = false;
    if (xLink) xLink.hidden = true;
    if (liLink) liLink.hidden = true;
    nativeKey.addEventListener("click", async () => {
      try {
        await navigator.share({ title, url });
      } catch (err) {
        // the reader closed the sheet: nothing to do. Any other failure falls back to Copy link.
        if ((err as { name?: string } | null)?.name !== "AbortError") void copyLink(nativeKey);
      }
    });
  } else {
    copyKey.hidden = false;
    copyKey.addEventListener("click", () => void copyLink(copyKey));
  }
}

init();
