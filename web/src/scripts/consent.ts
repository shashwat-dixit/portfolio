// Consent banner for PostHog (approach doc D2). PostHog's `loaded` callback (Analytics.astro) stores the
// real instance in window.__sdPosthog, sets window.__sdPosthogReady and fires "sd:posthog-ready".
// This module can run before or after that, so it checks the flag and also listens for the event.
// window.posthog is not used: during `loaded` it is still the snippet's stub, which lacks the consent methods.

interface PostHogConsent {
  get_explicit_consent_status(): "granted" | "denied" | "pending";
  opt_in_capturing(): void;
  opt_out_capturing(): void;
}

type ConsentWindow = Window & { __sdPosthog?: PostHogConsent; __sdPosthogReady?: boolean };

const w = window as ConsentWindow;
const banner = document.querySelector<HTMLElement>(".consent");
const reopeners = document.querySelectorAll<HTMLButtonElement>("[data-consent-open]");

const start = (): void => {
  const ph = w.__sdPosthog;
  if (!banner || !ph) return;
  const show = (on: boolean): void => {
    banner.hidden = !on;
  };
  banner.querySelector('[data-consent="allow"]')?.addEventListener("click", () => {
    ph.opt_in_capturing();
    banner.dataset.answered = "1";
    show(false);
  });
  banner.querySelector('[data-consent="deny"]')?.addEventListener("click", () => {
    ph.opt_out_capturing();
    banner.dataset.answered = "1";
    show(false);
  });
  // On phones the full-width banner would cover the hero keys, so wait until they scroll out of view.
  const showPending = (): void => {
    const keys = document.querySelector(".hero .actions");
    if (!keys || !matchMedia("(max-width: 40rem)").matches || !("IntersectionObserver" in window)) {
      show(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => {
      if (entry && !entry.isIntersecting && banner.dataset.answered !== "1") {
        show(true);
        io.disconnect();
      }
    });
    io.observe(keys);
  };
  reopeners.forEach((b) => {
    b.hidden = false;
    b.addEventListener("click", () => {
      show(true);
      banner.querySelector<HTMLButtonElement>("button")?.focus();
    });
  });
  if (ph.get_explicit_consent_status() === "pending") showPending();
};

if (w.__sdPosthogReady) start();
else document.addEventListener("sd:posthog-ready", start, { once: true });
