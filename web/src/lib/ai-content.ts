export const MARKDOWN_CONTENT_TYPE = "text/markdown; charset=utf-8";
export const PLAIN_TEXT_CONTENT_TYPE = "text/plain; charset=utf-8";

const AI_USER_AGENTS = [
  "gptbot",
  "chatgpt-user",
  "oai-searchbot",
  "claudebot",
  "claude-user",
  "claude-searchbot",
  "anthropic-ai",
  "perplexitybot",
  "perplexity-user",
  "google-extended",
  "applebot-extended",
  "bytespider",
  "ccbot",
  "meta-externalagent",
  "cohere-ai",
];

export type LlmsPost = {
  slug: string;
  title: string;
  description: string;
  contentMd?: string;
};

export function wantsMarkdown(request: Request): boolean {
  const url = new URL(request.url);
  if (url.searchParams.get("format") === "md") {
    return true;
  }
  if (acceptsMarkdownType(request)) {
    return true;
  }

  const ua = (request.headers.get("User-Agent") ?? "").toLowerCase();
  return AI_USER_AGENTS.some((bot) => ua.includes(bot));
}

export function acceptsMarkdownType(request: Request): boolean {
  const accept = request.headers.get("Accept") ?? "";
  for (const part of accept.split(",")) {
    const mediaType = part.trim().split(";")[0]?.trim().toLowerCase();
    if (mediaType === "text/markdown" || mediaType === "text/x-markdown") {
      return true;
    }
  }
  return false;
}

/**
 * The markdown route for an HTML URL that also serves markdown, or null. These URLs send HTML or
 * markdown by Accept and User-Agent, so both responses need Vary (approach doc D4).
 */
export function markdownPathFor(pathname: string): string | null {
  if (pathname === "/") {
    return "/index.md";
  }
  if (pathname === "/blog") {
    return "/blog.md";
  }
  if (pathname.startsWith("/blog/") && !pathname.startsWith("/blog/tag/") && !pathname.includes(".")) {
    const slug = pathname.slice("/blog/".length).replace(/\/+$/, "");
    return slug && !slug.includes("/") ? `/blog/${slug}.md` : null;
  }
  return null;
}

export function markdownRewritePath(pathname: string, request: Request): string | null {
  return wantsMarkdown(request) ? markdownPathFor(pathname) : null;
}

/** `Link: <url>; rel="canonical"` for a markdown copy, so a citation goes to the HTML page. */
export function canonicalLinkHeader(url: string): string {
  return `<${url}>; rel="canonical"`;
}

export function markdownHeaders(request?: Request, canonicalUrl?: string): HeadersInit {
  // ChatGPT's web reader rejects text/markdown with HTTP 400.
  // Serve plain text unless the client explicitly asked for markdown.
  const type =
    request && acceptsMarkdownType(request) ? MARKDOWN_CONTENT_TYPE : PLAIN_TEXT_CONTENT_TYPE;
  const headers: Record<string, string> = {
    "Content-Type": type,
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
    Vary: "Accept, User-Agent",
  };
  if (canonicalUrl) headers.Link = canonicalLinkHeader(canonicalUrl);
  return headers;
}

export function plainTextHeaders(): HeadersInit {
  return {
    "Content-Type": PLAIN_TEXT_CONTENT_TYPE,
    "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
  };
}

export function looksLikeMarkdown(body: string): boolean {
  const trimmed = body.trim();
  if (!trimmed) {
    return false;
  }
  return trimmed.startsWith("#") || trimmed.startsWith("---");
}

export function looksLikePostMarkdown(body: string): boolean {
  const trimmed = body.trim();
  if (!trimmed.startsWith("---")) {
    return false;
  }
  const closing = trimmed.indexOf("\n---", 3);
  if (closing === -1) {
    return false;
  }
  const frontmatter = trimmed.slice(3, closing);
  return /\btitle\s*:/.test(frontmatter) && /\bslug\s*:/.test(frontmatter);
}

export type LlmsExtras = {
  /** Short facts an answer engine can quote: "Role: ...", "Based in: ...". */
  facts?: string[];
  /** Absolute URL of the RSS feed. */
  feedUrl?: string;
};

export function buildLlmsTxt(
  siteUrl: string,
  name: string,
  description: string,
  posts: LlmsPost[],
  extras: LlmsExtras = {},
): string {
  const origin = siteUrl.replace(/\/$/, "");
  const lines = [`# ${name}`, "", `> ${description}`, ""];
  if (extras.facts?.length) {
    lines.push("## Facts", "", ...extras.facts.map((fact) => `- ${fact}`), "");
  }
  lines.push(
    "This file is an index of the site for language models and coding agents.",
    "Each link is the page to cite. The Markdown URL after it is a plain copy of the same page, for reading.",
    "",
    "## Pages",
    "",
    `- [Home](${origin}/): About, work, education, skills, projects, and contact. Markdown: ${origin}/index.md`,
    `- [Blog](${origin}/blog): Index of published writing. Markdown: ${origin}/blog.md`,
    `- [Full content](${origin}/llms-full.txt): Homepage plus every published post in one markdown file.`,
  );
  if (extras.feedUrl) {
    lines.push(`- [RSS feed](${extras.feedUrl}): New posts, newest first.`);
  }
  lines.push("", "## Blog", "");

  if (posts.length === 0) {
    lines.push("- No published posts yet.");
  } else {
    for (const post of posts) {
      // The article is the link to cite; the markdown copy is for reading (approach doc D4).
      const desc = post.description?.trim() ? `: ${post.description.trim()}` : "";
      const end = /[.!?]$/.test(desc) ? "" : ".";
      lines.push(`- [${post.title}](${origin}/blog/${post.slug})${desc}${end} Markdown: ${origin}/blog/${post.slug}.md`);
    }
  }

  lines.push("");
  return lines.join("\n");
}

export function buildLlmsFullTxt(homepage: string, posts: LlmsPost[]): string {
  const parts = [homepage.trim()];
  for (const post of posts) {
    const body = (post.contentMd ?? "").trim() || `# ${post.title}\n\n${post.description}`;
    parts.push(body);
  }
  return `${parts.join("\n\n---\n\n")}\n`;
}

export function buildBlogIndexMarkdown(siteUrl: string, posts: LlmsPost[]): string {
  const origin = siteUrl.replace(/\/$/, "");
  const lines = [
    "# Blog",
    "",
    "Published posts. Each heading links to the article to cite. The Markdown line is a plain copy of it, for reading.",
    "",
  ];

  if (posts.length === 0) {
    lines.push("No published posts yet.");
  } else {
    for (const post of posts) {
      lines.push(`## [${post.title}](${origin}/blog/${post.slug})`);
      lines.push("");
      if (post.description?.trim()) {
        lines.push(post.description.trim());
        lines.push("");
      }
      lines.push(`Markdown: ${origin}/blog/${post.slug}.md`);
      lines.push("");
    }
  }

  return `${lines.join("\n").trim()}\n`;
}

export function buildRobotsTxt(siteUrl: string): string {
  const origin = siteUrl.replace(/\/$/, "");
  const aiAgents = [
    "GPTBot",
    "ChatGPT-User",
    "OAI-SearchBot",
    "ClaudeBot",
    "Claude-User",
    "Claude-SearchBot",
    "PerplexityBot",
    "Perplexity-User",
    "Google-Extended",
    "Applebot-Extended",
  ];

  // llms.txt is named in a comment: "LLMs-Txt:" is not a robots.txt directive, and Lighthouse fails the file for it.
  const lines = [
    "# Allow search and AI crawlers. Markdown copies live at *.md, /llms.txt, and /llms-full.txt.",
    "User-agent: *",
    "Allow: /",
    "",
  ];

  for (const agent of aiAgents) {
    lines.push(`User-agent: ${agent}`);
    lines.push("Allow: /");
    lines.push("");
  }

  lines.push(`Sitemap: ${origin}/sitemap.xml`);
  lines.push("");
  return lines.join("\n");
}

export type SitemapPost = { slug: string; date?: string | null };

/** "2026-01-05T00:00:00Z" -> "2026-01-05". Undefined for a missing or invalid date. */
function day(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString().slice(0, 10);
}

/**
 * One sitemap (approach doc D6). A post's `lastmod` is its date, and /blog takes the newest one.
 * The home page has no `lastmod`: a date that is always today teaches crawlers
 * to ignore the field.
 */
export function buildSitemapXml(siteUrl: string, posts: SitemapPost[]): string {
  // Only the HTML pages to index (approach doc D3): no tag pages, no text files, no markdown
  // alternates. /llms.txt and the .md copies stay public and are linked from robots.txt and <head>.
  const origin = siteUrl.replace(/\/$/, "");
  const postDays = posts.map((post) => day(post.date)).filter((d): d is string => Boolean(d)).sort();
  const urls: { loc: string; lastmod?: string }[] = [
    { loc: `${origin}/` },
    { loc: `${origin}/blog`, lastmod: postDays.at(-1) },
    ...posts.map((post) => ({ loc: `${origin}/blog/${post.slug}`, lastmod: day(post.date) })),
  ];

  const body = urls
    .map(({ loc, lastmod }) => {
      const lastmodTag = lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : "";
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>${lastmodTag}\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

/**
 * Adds keys to a markdown file's front matter, so an answer engine can cite the author and the
 * canonical page. Keys the front matter already has stay as they are. With no front matter, the
 * keys become a new block. Values are YAML double-quoted strings (JSON string syntax).
 */
export function addFrontMatterKeys(markdown: string, keys: Record<string, string | undefined>): string {
  const entries = Object.entries(keys).filter((entry): entry is [string, string] => Boolean(entry[1]));
  const match = /^---\r?\n([\s\S]*?)\r?\n---(\r?\n|$)/.exec(markdown);
  if (!match) {
    const block = entries.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
    return `---\n${block}\n---\n\n${markdown}`;
  }
  const front = match[1];
  const missing = entries.filter(([key]) => !new RegExp(`^${key}\\s*:`, "m").test(front));
  if (missing.length === 0) return markdown;
  const added = missing.map(([key, value]) => `${key}: ${JSON.stringify(value)}`).join("\n");
  return `---\n${front}\n${added}\n---${match[2]}${markdown.slice(match[0].length)}`;
}
