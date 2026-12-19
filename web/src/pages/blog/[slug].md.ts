import type { APIRoute } from "astro";
import { getPostBySlug } from "@/lib/api";
import { addFrontMatterKeys, looksLikePostMarkdown, markdownHeaders } from "@/lib/ai-content";
import { validIso } from "@/lib/dates";
import { CONFIG } from "@/data/config";
import { DATA } from "@/data/resume";

export const GET: APIRoute = async ({ params, request }) => {
  const slug = params.slug;
  if (!slug) {
    return new Response("Not found\n", { status: 404 });
  }

  try {
    const post = await getPostBySlug(slug);
    // AI crawlers get this file, not the HTML with its JSON-LD, so the front matter carries the
    // author and the canonical page (approach doc D4, R9). contentMd already has title, slug and dates.
    const canonical = `${CONFIG.site.url}/blog/${encodeURIComponent(post.slug)}`;
    const author = post.author || DATA.name;
    const body = post.contentMd?.trim()
      ? addFrontMatterKeys(post.contentMd, { author, canonical })
      : addFrontMatterKeys(`${post.description}\n`, {
          title: post.title,
          slug: post.slug,
          author,
          date: validIso(post.date)?.slice(0, 10),
          canonical,
        });

    if (!looksLikePostMarkdown(body) && !body.trim().startsWith("#")) {
      console.warn("Post markdown did not look like markdown:", slug);
    }

    return new Response(body.endsWith("\n") ? body : `${body}\n`, {
      headers: markdownHeaders(request, canonical),
    });
  } catch {
    return new Response("Not found\n", { status: 404 });
  }
};
