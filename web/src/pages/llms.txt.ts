import type { APIRoute } from "astro";
import { DATA } from "@/data/resume";
import { CONFIG } from "@/data/config";
import { getAllPosts } from "@/lib/api";
import { buildLlmsTxt, plainTextHeaders } from "@/lib/ai-content";

// Facts an answer engine can quote without reading the whole site (approach doc, AEO).
function facts(): string[] {
  const { now, about, contact } = DATA;
  const { GitHub, LinkedIn, Twitter } = contact.social;
  return [
    `Role: software engineer at ${now.company} (${now.role})`,
    `Before: ${about.before.company} (${about.before.role})`,
    `Based in: ${DATA.location}`,
    `Education: ${about.degree.line}`,
    `Research: ${about.research.line} ${about.research.href ?? ""}`.trim(),
    `Contact: ${contact.email}`,
    `Profiles: ${[GitHub.url, LinkedIn.url, Twitter.url].join(", ")}`,
  ];
}

export const GET: APIRoute = async () => {
  let posts: Awaited<ReturnType<typeof getAllPosts>> = [];
  try {
    posts = await getAllPosts();
  } catch (error) {
    console.error("Failed to load posts for llms.txt:", error);
  }

  const body = buildLlmsTxt(CONFIG.site.url, DATA.name, DATA.description, posts, {
    facts: facts(),
    feedUrl: `${CONFIG.site.url}${CONFIG.feed.rssPath}`,
  });
  return new Response(body, { headers: plainTextHeaders() });
};
