import type { APIRoute } from "astro";
import { renderOgImage } from "@/lib/og-image";

// The home card. Built once with the site, so it is a static file in dist/client, which the image
// routes also send when they fail (approach doc D1).
export const prerender = true;

export const GET: APIRoute = async () => {
  const png = await renderOgImage({ kind: "home" });
  return new Response(Buffer.from(png), { headers: { "Content-Type": "image/png" } });
};
