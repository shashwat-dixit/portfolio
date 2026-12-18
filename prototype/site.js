/* Shared page scripts for blog.html and post.html: nav marker, nav fold, theme key.
   Copied from the inline scripts in index.html, with two changes:
   - the marker rests on the link marked aria-current="page" (Blog)
   - the theme is stored in localStorage["theme"] as "dark" or "light" (design.md D3) */
(() => {
  const nav = document.querySelector('.navpill');
  const ink = nav.querySelector('.navpill__ink');
  const links = [...nav.querySelectorAll('a')];
  const current = nav.querySelector('a[aria-current="page"]');
  const show = (a, still) => {
    links.forEach((l) => l.classList.toggle('is-lit', l === a));
    if (!a) { ink.style.opacity = '0'; return; }
    if (still) ink.style.transition = 'none';
    ink.style.width = a.offsetWidth + 'px';
    ink.style.transform = `translateX(${a.offsetLeft}px)`;
    ink.style.opacity = '1';
    if (still) { void ink.offsetWidth; ink.style.transition = ''; }
  };
  links.forEach((a) => { a.addEventListener('mouseenter', () => show(a)); a.addEventListener('focus', () => show(a)); });
  nav.addEventListener('mouseleave', () => show(current));
  nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget)) show(current); });
  // rest on the active link at once (no slide on page load), again when the font and the width settle
  show(current, true);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (!nav.matches(':hover')) show(current, true); });
  addEventListener('resize', () => show(nav.matches(':hover') ? nav.querySelector('.is-lit') : current, true));
})();

(() => {
  const bar = document.querySelector('.topbar');
  const nav = bar.querySelector('.navpill');
  const top = bar.querySelector('.totop');
  const barMode = bar.querySelector('.barmode');
  const btn = top.querySelector('button');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const measure = () => {
    // layout offsets (both relative to the sticky bar) ignore the running transforms
    const fly = (top.offsetLeft + top.offsetWidth / 2) - (nav.offsetLeft + nav.offsetWidth / 2);
    bar.style.setProperty('--fly', `${Math.round(fly)}px`);
  };
  const set = (collapsed) => {
    bar.classList.toggle('is-collapsed', collapsed);
    nav.inert = collapsed; top.inert = !collapsed; barMode.inert = !collapsed;
  };
  document.documentElement.classList.add('js');
  top.hidden = false; top.inert = true; barMode.hidden = false; barMode.inert = true;
  btn.addEventListener('click', () => scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }));
  // fold once the page moves; unfold back near the top (two thresholds so it does not flicker)
  const onScroll = () => {
    const y = scrollY, folded = bar.classList.contains('is-collapsed');
    if (!folded && y > 80) { measure(); set(true); }
    else if (folded && y < 40) set(false);
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  addEventListener('resize', measure);
  measure();
})();

(() => {
  const root = document.documentElement;
  const btns = document.querySelectorAll('.mode');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const isNight = () => root.dataset.palette === 'night';
  const label = () => btns.forEach((b) => b.setAttribute('aria-label', isNight() ? 'Switch to light theme' : 'Switch to dark theme'));
  const apply = (night) => {
    if (night) root.dataset.palette = 'night'; else delete root.dataset.palette;
    root.classList.toggle('dark', night);
    try { localStorage.setItem('theme', night ? 'dark' : 'light'); } catch (e) {}
    label();
  };
  btns.forEach((btn) => btn.addEventListener('click', () => {
    const next = !isNight();
    if (!document.startViewTransition || calm.matches) { apply(next); return; }
    // the new theme grows out of the button
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    vt.ready.then(() => document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
      { duration: 700, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', pseudoElement: '::view-transition-new(root)' }
    ));
  }));
  label();
})();
