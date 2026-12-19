import { defineMiddleware } from "astro:middleware";
import { markdownPathFor, wantsMarkdown } from "@/lib/ai-content";

export const onRequest = defineMiddleware(async (ctx, next) => {
  // /blog and /blog/<slug> send HTML or markdown at one URL, chosen by Accept and User-Agent.
  // Both answers carry Vary, so a cache keeps them apart (approach doc D4). `/` is prerendered,
  // so it is always HTML; agents read /index.md.
  const shared = ctx.isPrerendered ? null : markdownPathFor(ctx.url.pathname);
  const rewriteTo = shared && wantsMarkdown(ctx.request) ? shared : null;
  const response = rewriteTo ? await ctx.rewrite(rewriteTo) : await next();

  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  if (shared) {
    response.headers.set("Vary", "Accept, User-Agent");
  }
  return response;
});
