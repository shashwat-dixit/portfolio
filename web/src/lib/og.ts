// Share image URLs. OG_VERSION is in every URL, so apps that cache previews by URL (LinkedIn, Slack)
// fetch the card again after a design change (approach doc D3). Bump it when the card design changes.
// No `@/` imports: node tests import this file directly.
export const OG_VERSION = "2";

export const HOME_OG_PATH = "/og.png";
export const BLOG_INDEX_OG_PATH = "/og/blog.png";

function withVersion(path: string, params = new URLSearchParams()): string {
  params.set("v", OG_VERSION);
  return `${path}?${params.toString()}`;
}

export function homeOgImagePath(): string {
  return withVersion(HOME_OG_PATH);
}

export function blogPostOgImagePath(slug: string): string {
  return withVersion(`/og/blog/${encodeURIComponent(slug)}.png`);
}

export function blogOgImagePath(title?: string, description?: string): string {
  const params = new URLSearchParams();
  if (title) params.set("title", title);
  if (description) params.set("description", description);
  return withVersion(BLOG_INDEX_OG_PATH, params);
}
