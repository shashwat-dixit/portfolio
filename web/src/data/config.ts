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
  analytics: {
    posthogKey: import.meta.env.PUBLIC_POSTHOG_KEY || "",
    posthogHost: import.meta.env.PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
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
