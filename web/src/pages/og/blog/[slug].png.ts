import type { APIRoute } from "astro";
import { getPostBySlug } from "@/lib/api";
import { formatDay, validIso } from "@/lib/dates";
import { fallbackOgResponse, pngResponse, renderOgImage } from "@/lib/og-image";
import { DATA } from "@/data/resume";

export const GET: APIRoute = async ({ params }) => {
  const slug = params.slug;
  if (!slug) {
    return new Response("Not found", { status: 404 });
  }

  try {
    const post = await getPostBySlug(slug);
    // A post synced without a valid date has `date: null`: show only the reading time.
    const date = validIso(post.date);
    const meta = [date ? formatDay(date) : null, post.readingTime ? `${post.readingTime} min read` : null]
      .filter(Boolean)
      .join(" · ");
    const png = await renderOgImage({
      kind: "post",
      title: post.title,
      description: post.description || DATA.description,
      meta: meta || undefined,
      author: post.author || DATA.name,
    });
    return pngResponse(png);
  } catch (error) {
    if (error instanceof Error && /404|not found/i.test(error.message)) {
      return new Response("Not found", { status: 404 });
    }
    console.error("Failed to render blog OG image:", error);
    return fallbackOgResponse();
  }
};
