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
    // The home page title. Search results and answer engines quote it (approach doc D5).
    homeTitle: "Shashwat Dixit | Software Engineer, Backend and Payments",
    twitterCard: "summary_large_image" as const,
    robots: "index, follow",
  },

  // ---------------------------------------------------------------------------
  // Blog Settings
  // ---------------------------------------------------------------------------
  blog: {
    postsPerPage: 10,
    // The blog index share card and the RSS channel (backend/internal/handler/feed.go) use these words.
    title: "Notes from the backend",
    description: "What I shipped, what broke and what I would change.",
  },

  // ---------------------------------------------------------------------------
  // Feeds
  // ---------------------------------------------------------------------------
  // Caddy sends /rss.xml to the backend feed at /api/feed.xml (approach doc D7b).
  feed: {
    rssPath: "/rss.xml",
  },

} as const;
