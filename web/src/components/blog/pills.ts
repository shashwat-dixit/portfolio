// Server-side helpers for the list pages: pills counted from the published posts, and the capped optional call.
import { getAllPosts, type PostSummary } from "@/lib/api";
import { slugify } from "@/lib/tags";

export interface Pill {
  name: string;
  slug: string;
  count: number;
}

/** Tags with at least one published post, sorted by count (high first), then by name. */
export function buildPills(posts: PostSummary[]): Pill[] {
  const byslug = new Map<string, Pill>();
  for (const post of posts) {
    if (post.status === "draft") continue;
    const seen = new Set<string>();
    for (const name of post.tags ?? []) {
      const slug = slugify(name);
      if (!slug || seen.has(slug)) continue;
      seen.add(slug);
      const pill = byslug.get(slug);
      if (pill) pill.count += 1;
      else byslug.set(slug, { name: name.trim(), slug, count: 1 });
    }
  }
  return [...byslug.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/** `getAllPosts()` with a cap, so the optional pills never hold the page (D6). */
export function allPostsWithin(ms: number): Promise<PostSummary[]> {
  let timer: ReturnType<typeof setTimeout>;
  const cap = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`getAllPosts exceeded ${ms} ms`)), ms);
  });
  return Promise.race([getAllPosts(), cap]).finally(() => clearTimeout(timer));
}
