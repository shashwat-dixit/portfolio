import type { APIRoute } from "astro";
import { fallbackOgResponse, pngResponse, renderOgImage } from "@/lib/og-image";
import { CONFIG } from "@/data/config";

export const GET: APIRoute = async ({ url }) => {
  const title = url.searchParams.get("title")?.trim() || CONFIG.blog.title;
  const description = url.searchParams.get("description")?.trim() || CONFIG.blog.description;

  try {
    return pngResponse(await renderOgImage({ kind: "index", title, description }));
  } catch (error) {
    console.error("Failed to render blog index OG image:", error);
    return fallbackOgResponse();
  }
};
