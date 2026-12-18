// Tag slugs follow the backend rule (backend/internal/repository/tag_repo.go, slugify):
// lower(trim(name)) with spaces replaced by "-". No `@/` imports: node tests import this file directly.

export function slugify(name: string): string {
  return name.trim().replaceAll(" ", "-").toLowerCase();
}

/** Link to a tag page. Accepts a tag name or a slug; the slug is URL-encoded ("CI/CD", "C#"). */
export function tagHref(nameOrSlug: string): string {
  return `/blog/tag/${encodeURIComponent(slugify(nameOrSlug))}`;
}
