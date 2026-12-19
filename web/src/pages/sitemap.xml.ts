import type { APIRoute } from "astro";
import { CONFIG } from "@/data/config";
import { allPostsWithin } from "@/lib/api";
import { buildSitemapXml, type SitemapPost } from "@/lib/ai-content";

export const GET: APIRoute = async () => {
  // Capped at 3 s: a slow API gives a sitemap with the static pages, not a held request.
  let posts: SitemapPost[] = [];
  try {
    posts = (await allPostsWithin(3000)).map((post) => ({ slug: post.slug, date: post.date }));
  } catch (error) {
    console.error("Failed to load posts for sitemap:", error);
  }

  return new Response(buildSitemapXml(CONFIG.site.url, posts), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    },
  });
};
