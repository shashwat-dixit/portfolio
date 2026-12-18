// Theme keys. The head script applies the stored theme before paint; this handles the press.

import { track } from "../lib/analytics";

const root = document.documentElement;
const buttons = document.querySelectorAll<HTMLButtonElement>(".mode");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

const isNight = (): boolean => root.dataset.palette === "night";

const updateLabels = (): void => {
  const label = isNight() ? "Switch to light theme" : "Switch to dark theme";
  buttons.forEach((b) => b.setAttribute("aria-label", label));
};

const apply = (night: boolean): void => {
  if (night) root.dataset.palette = "night";
  else delete root.dataset.palette;
  // the old blog layout reads .dark
  root.classList.toggle("dark", night);
  try {
    localStorage.setItem("theme", night ? "dark" : "light");
  } catch {
    // storage blocked: the theme still changes for this visit
  }
  updateLabels();
};

buttons.forEach((btn) =>
  btn.addEventListener("click", () => {
    const next = !isNight();
    track("theme_changed", { to: next ? "dark" : "light" });
    if (!document.startViewTransition || calm.matches) {
      apply(next);
      return;
    }
    // the new theme grows out of the button
    const r = btn.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const end = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    const vt = document.startViewTransition(() => apply(next));
    void vt.ready.then(() =>
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${end}px at ${x}px ${y}px)`] },
        {
          duration: 700,
          easing: "cubic-bezier(0.65, 0, 0.35, 1)",
          pseudoElement: "::view-transition-new(root)",
        },
      ),
    );
  }),
);

updateLabels();
