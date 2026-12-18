export const CONFIG = {
  // ---------------------------------------------------------------------------
  // API Settings
  // ---------------------------------------------------------------------------
  api: {
    baseUrl: import.meta.env.PUBLIC_API_URL || "http://localhost:8080",
  },

  // ---------------------------------------------------------------------------
  // Analytics (PostHog)
  // ---------------------------------------------------------------------------
  // The project key is public: it ships in every page. PUBLIC_POSTHOG_KEY overrides it (tests use a
  // fake one), and "off" turns PostHog off for a build. PostHog only starts on `hosts`, so local and
  // preview runs send nothing. Events go through the Caddy proxy at `apiHost` (see Caddyfile).
  analytics: {
    posthogKey: ((key) => (key === "off" ? "" : key || "phc_rNysHysEBpwM3X2uuUJUPDSnQHqvgpBZUcAKGEu5NYWP"))(
      import.meta.env.PUBLIC_POSTHOG_KEY,
    ),
    apiHost: "/sd-relay",
    uiHost: "https://us.posthog.com",
    hosts: (import.meta.env.PUBLIC_POSTHOG_HOSTS || "shashwatdixit.com,www.shashwatdixit.com")
      .split(",")
      .map((h: string) => h.trim())
      .filter(Boolean),
  },

  // ---------------------------------------------------------------------------
  // Site Settings
  // ---------------------------------------------------------------------------
  site: {
    url: "https://shashwatdixit.com",
    locale: "en_US",
    twitterHandle: "@shashwatmain",
  },

  // ---------------------------------------------------------------------------
  // SEO Settings
  // ---------------------------------------------------------------------------
  seo: {
    titleTemplate: "%s | %n", // %s = page title, %n = DATA.name
    twitterCard: "summary_large_image" as const,
    robots: "index, follow",
  },

  // ---------------------------------------------------------------------------
  // Blog Settings
  // ---------------------------------------------------------------------------
  blog: {
    postsPerPage: 10,
  },

} as const;
