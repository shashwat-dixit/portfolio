// Nav pill (marker, hover, scroll-spy) and nav fold (back-to-top key). The `js` class is set by the head script.

function initMarker(): void {
  const nav = document.querySelector<HTMLElement>(".navpill");
  const ink = nav?.querySelector<HTMLElement>(".navpill__ink");
  if (!nav || !ink) return;

  const links = [...nav.querySelectorAll<HTMLAnchorElement>("a")];
  // The link for the page itself (Blog on blog pages). Never touched by the scroll spy.
  const pageLink = nav.querySelector<HTMLAnchorElement>('a[aria-current="page"]');
  // The link the scroll spy points at (a section of this page), if any.
  let spyLink: HTMLAnchorElement | null = null;
  const resting = (): HTMLAnchorElement | null => spyLink ?? pageLink;

  const show = (a: HTMLAnchorElement | null | undefined, still = false): void => {
    links.forEach((l) => l.classList.toggle("is-lit", l === a));
    if (!a) {
      ink.style.opacity = "0";
      return;
    }
    // rest on a link at once (no slide on page load)
    if (still) ink.style.transition = "none";
    ink.style.width = `${a.offsetWidth}px`;
    ink.style.transform = `translateX(${a.offsetLeft}px)`;
    ink.style.opacity = "1";
    if (still) {
      void ink.offsetWidth;
      ink.style.transition = "";
    }
  };

  links.forEach((a) => {
    a.addEventListener("mouseenter", () => show(a));
    a.addEventListener("focus", () => show(a));
  });
  nav.addEventListener("mouseleave", () => show(resting()));
  nav.addEventListener("focusout", (e) => {
    if (!nav.contains(e.relatedTarget as Node | null)) show(resting());
  });

  if (pageLink) {
    show(pageLink, true);
    // again when the font and the width settle
    document.fonts?.ready.then(() => {
      if (!nav.matches(":hover")) show(resting(), true);
    });
  }

  // Scroll spy: only hash links that point at a section of this page ("/#work" on "/").
  // A heading id in a post body can never match a nav link on a blog page.
  const spyLinks = links.filter((a) => a.hash && a.pathname === location.pathname);
  const bySection = new Map<string, HTMLAnchorElement>(
    spyLinks.map((a) => [decodeURIComponent(a.hash.slice(1)), a]),
  );
  if (bySection.size > 0) {
    const seen = new Set<string>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) seen.add(e.target.id);
          else seen.delete(e.target.id);
        });
        const id = [...bySection.keys()].find((k) => seen.has(k));
        spyLink = id ? (bySection.get(id) ?? null) : null;
        spyLinks.forEach((l) => {
          if (l === spyLink) l.setAttribute("aria-current", "true");
          else l.removeAttribute("aria-current");
        });
        if (!nav.matches(":hover")) show(resting());
      },
      { rootMargin: "-40% 0px -55% 0px" },
    );
    bySection.forEach((_, id) => {
      const section = document.getElementById(id);
      if (section) io.observe(section);
    });
  }
  addEventListener("resize", () =>
    show(nav.matches(":hover") ? nav.querySelector<HTMLAnchorElement>(".is-lit") : resting()),
  );
}

function initFold(): void {
  const bar = document.querySelector<HTMLElement>(".topbar");
  const nav = bar?.querySelector<HTMLElement>(".navpill");
  const top = bar?.querySelector<HTMLElement>(".totop");
  const barMode = bar?.querySelector<HTMLElement>(".barmode");
  const btn = top?.querySelector<HTMLButtonElement>("button");
  if (!bar || !nav || !top || !barMode || !btn) return;

  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  const measure = (): void => {
    // layout offsets (both relative to the sticky bar) ignore the running transforms
    const fly = top.offsetLeft + top.offsetWidth / 2 - (nav.offsetLeft + nav.offsetWidth / 2);
    bar.style.setProperty("--fly", `${Math.round(fly)}px`);
  };
  const set = (collapsed: boolean): void => {
    bar.classList.toggle("is-collapsed", collapsed);
    nav.inert = collapsed;
    top.inert = !collapsed;
    barMode.inert = !collapsed;
  };

  top.hidden = false;
  top.inert = true;
  barMode.hidden = false;
  barMode.inert = true;
  btn.addEventListener("click", () => scrollTo({ top: 0, behavior: calm.matches ? "auto" : "smooth" }));

  // fold once the page moves; unfold back near the top (two thresholds so it does not flicker)
  const onScroll = (): void => {
    const folded = bar.classList.contains("is-collapsed");
    if (!folded && scrollY > 80) {
      measure();
      set(true);
    } else if (folded && scrollY < 40) set(false);
  };
  addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  addEventListener("resize", measure);
  measure();
}

initMarker();
initFold();
