import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addFrontMatterKeys,
  canonicalLinkHeader,
  buildBlogIndexMarkdown,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  looksLikeMarkdown,
  looksLikePostMarkdown,
  markdownHeaders,
  markdownPathFor,
  markdownRewritePath,
  plainTextHeaders,
  wantsMarkdown,
} from "./ai-content.ts";

function request(path: string, headers: Record<string, string> = {}): Request {
  return new Request(`https://shashwatdixit.com${path}`, { headers });
}

describe("wantsMarkdown", () => {
  it("is false for a normal browser request", () => {
    assert.equal(
      wantsMarkdown(
        request("/", {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "User-Agent": "Mozilla/5.0",
        })
      ),
      false
    );
  });

  it("is true for ?format=md", () => {
    assert.equal(wantsMarkdown(request("/blog/some-post?format=md")), true);
  });

  it("is true for Accept: text/markdown", () => {
    assert.equal(
      wantsMarkdown(request("/", { Accept: "text/markdown; charset=utf-8" })),
      true
    );
  });

  it("does not treat */* as markdown", () => {
    assert.equal(wantsMarkdown(request("/", { Accept: "*/*" })), false);
  });

  it("is true for ChatGPT and GPTBot user agents", () => {
    assert.equal(
      wantsMarkdown(request("/", { "User-Agent": "ChatGPT-User/1.0" })),
      true
    );
    assert.equal(
      wantsMarkdown(request("/", { "User-Agent": "Mozilla/5.0 AppleWebKit/537.36 (compatible; GPTBot/1.2)" })),
      true
    );
  });

  it("does not rewrite Googlebot to markdown", () => {
    assert.equal(
      wantsMarkdown(request("/", { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" })),
      false
    );
  });
});

describe("markdownRewritePath", () => {
  const mdReq = request("/", { Accept: "text/markdown" });

  it("rewrites home, blog list, and post URLs", () => {
    assert.equal(markdownRewritePath("/", mdReq), "/index.md");
    assert.equal(markdownRewritePath("/blog", mdReq), "/blog.md");
    assert.equal(
      markdownRewritePath("/blog/django-orm-query-optimization", mdReq),
      "/blog/django-orm-query-optimization.md"
    );
  });

  it("leaves markdown, robots, and asset paths alone", () => {
    assert.equal(markdownRewritePath("/index.md", mdReq), null);
    assert.equal(markdownRewritePath("/llms.txt", mdReq), null);
    assert.equal(markdownRewritePath("/robots.txt", mdReq), null);
    assert.equal(markdownRewritePath("/favicon.ico", mdReq), null);
    assert.equal(markdownRewritePath("/og/blog.png", mdReq), null);
    assert.equal(markdownRewritePath("/blog/tag/code", mdReq), null);
  });

  it("does not rewrite HTML-only browser traffic", () => {
    assert.equal(
      markdownRewritePath("/", request("/", { Accept: "text/html" })),
      null
    );
  });
});

describe("markdown documents", () => {
  const posts = [
    {
      slug: "django-orm-query-optimization",
      title: "Optimizing Django ORM Queries",
      description: "Practical patterns for eliminating N+1 queries.",
      contentMd: `---
title: "Optimizing Django ORM Queries"
slug: django-orm-query-optimization
---

# Body
`,
    },
  ];

  it("builds llms.txt with .md links", () => {
    const body = buildLlmsTxt(
      "https://shashwatdixit.com",
      "Shashwat Dixit",
      "Software engineer.",
      posts
    );
    assert.equal(looksLikeMarkdown(body), true);
    assert.match(body, /^# Shashwat Dixit/m);
    assert.match(body, /https:\/\/shashwatdixit\.com\/index\.md/);
    assert.match(
      body,
      /https:\/\/shashwatdixit\.com\/blog\/django-orm-query-optimization\.md/
    );
  });

  it("keeps post frontmatter in the full dump", () => {
    const homepage = "# Shashwat Dixit\n\nHello.";
    const body = buildLlmsFullTxt(homepage, posts);
    assert.equal(looksLikeMarkdown(body), true);
    assert.equal(looksLikePostMarkdown(posts[0].contentMd ?? ""), true);
    assert.match(body, /^---$/m);
    assert.match(body, /slug: django-orm-query-optimization/);
  });

  it("builds a markdown blog index", () => {
    const body = buildBlogIndexMarkdown("https://shashwatdixit.com", posts);
    assert.equal(looksLikeMarkdown(body), true);
    assert.match(body, /^# Blog/m);
    assert.match(body, /django-orm-query-optimization\.md/);
  });

  it("allows GPTBot in robots.txt and points at llms.txt", () => {
    const body = buildRobotsTxt("https://shashwatdixit.com");
    assert.match(body, /User-agent: GPTBot/);
    assert.match(body, /Allow: \//);
    assert.match(body, /^# .*\/llms\.txt/m);
    // Any other directive makes Lighthouse report "robots.txt is not valid".
    for (const line of body.split("\n").filter((l) => l && !l.startsWith("#"))) {
      assert.match(line, /^(User-agent|Allow|Sitemap): /);
    }
    assert.match(body, /Sitemap: https:\/\/shashwatdixit\.com\/sitemap\.xml/);
  });

  it("lists only the HTML pages to index in the sitemap", () => {
    const xml = buildSitemapXml("https://shashwatdixit.com", [
      { slug: "django-orm-query-optimization", date: "2025-11-29T00:00:00Z" },
    ]);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    assert.deepEqual(locs, [
      "https://shashwatdixit.com/",
      "https://shashwatdixit.com/blog",
      "https://shashwatdixit.com/blog/django-orm-query-optimization",
    ]);
    assert.doesNotMatch(xml, /xhtml|llms|\.md|\/blog\/tag\//);
  });

  it("uses each post's date as lastmod, and the newest for /blog", () => {
    const xml = buildSitemapXml("https://shashwatdixit.com", [
      { slug: "new", date: "2026-01-05T00:00:00Z" },
      { slug: "old", date: "2025-11-29T00:00:00Z" },
      { slug: "undated", date: null },
    ]);
    assert.match(xml, /<loc>https:\/\/shashwatdixit\.com\/blog\/new<\/loc>\n    <lastmod>2026-01-05<\/lastmod>/);
    assert.match(xml, /<loc>https:\/\/shashwatdixit\.com\/blog<\/loc>\n    <lastmod>2026-01-05<\/lastmod>/);
    assert.match(xml, /<loc>https:\/\/shashwatdixit\.com\/blog\/undated<\/loc>\n  <\/url>/);
    assert.match(xml, /<loc>https:\/\/shashwatdixit\.com\/<\/loc>\n  <\/url>/);
    assert.doesNotMatch(xml, /1970/);
  });

  it("links the article first and the markdown copy second in llms.txt", () => {
    const body = buildLlmsTxt("https://shashwatdixit.com", "Shashwat Dixit", "Engineer.", posts);
    assert.match(
      body,
      /- \[Optimizing Django ORM Queries\]\(https:\/\/shashwatdixit\.com\/blog\/django-orm-query-optimization\)[^\n]* Markdown: https:\/\/shashwatdixit\.com\/blog\/django-orm-query-optimization\.md$/m,
    );
    assert.match(body, /- \[Home\]\(https:\/\/shashwatdixit\.com\/\):[^\n]* Markdown: https:\/\/shashwatdixit\.com\/index\.md$/m);
    assert.doesNotMatch(body, /\]\([^)]*\.md\)/);
  });

  it("links the article first in the markdown blog index", () => {
    const body = buildBlogIndexMarkdown("https://shashwatdixit.com", posts);
    assert.match(body, /^## \[Optimizing Django ORM Queries\]\(https:\/\/shashwatdixit\.com\/blog\/django-orm-query-optimization\)$/m);
    assert.match(body, /^Markdown: https:\/\/shashwatdixit\.com\/blog\/django-orm-query-optimization\.md$/m);
  });

  it("knows which URLs share HTML and markdown", () => {
    assert.equal(markdownPathFor("/"), "/index.md");
    assert.equal(markdownPathFor("/blog"), "/blog.md");
    assert.equal(markdownPathFor("/blog/a-post"), "/blog/a-post.md");
    assert.equal(markdownPathFor("/blog/tag/go"), null);
    assert.equal(markdownPathFor("/blog/a-post.md"), null);
    assert.equal(markdownPathFor("/blog/a/b"), null);
    assert.equal(markdownPathFor("/og/blog.png"), null);
  });

  it("points markdown copies at their canonical page", () => {
    const headers = new Headers(markdownHeaders(undefined, "https://shashwatdixit.com/blog/x"));
    assert.equal(headers.get("Link"), '<https://shashwatdixit.com/blog/x>; rel="canonical"');
    assert.equal(headers.get("Vary"), "Accept, User-Agent");
    assert.equal(new Headers(markdownHeaders()).get("Link"), null);
    assert.equal(canonicalLinkHeader("https://shashwatdixit.com/"), '<https://shashwatdixit.com/>; rel="canonical"');
  });

  it("adds facts and the feed to llms.txt", () => {
    const body = buildLlmsTxt("https://shashwatdixit.com", "Shashwat Dixit", "Engineer.", [], {
      facts: ["Based in: Bengaluru, India"],
      feedUrl: "https://shashwatdixit.com/rss.xml",
    });
    assert.match(body, /## Facts\n\n- Based in: Bengaluru, India\n/);
    assert.match(body, /\[RSS feed\]\(https:\/\/shashwatdixit\.com\/rss\.xml\)/);
  });

  it("adds missing keys to an existing front matter", () => {
    const md = "---\ntitle: \"T\"\nslug: t\n---\n\n# Body\n";
    const out = addFrontMatterKeys(md, { author: "Shashwat Dixit", slug: "other", canonical: undefined });
    assert.equal(out, '---\ntitle: "T"\nslug: t\nauthor: "Shashwat Dixit"\n---\n\n# Body\n');
    assert.equal((out.match(/^---$/gm) ?? []).length, 2);
  });

  it("builds a front matter when the markdown has none", () => {
    const out = addFrontMatterKeys("Description.\n", { title: 'Say "hi"', date: undefined });
    assert.equal(out, '---\ntitle: "Say \\"hi\\""\n---\n\nDescription.\n');
  });

  it("serves agent markdown as text/plain unless markdown is explicitly accepted", () => {
    const headers = new Headers(plainTextHeaders());
    assert.equal(headers.get("Content-Type"), "text/plain; charset=utf-8");
    assert.equal(
      new Headers(markdownHeaders()).get("Content-Type"),
      "text/plain; charset=utf-8"
    );
    assert.equal(
      new Headers(
        markdownHeaders(request("/blog/slug.md", { Accept: "text/markdown" }))
      ).get("Content-Type"),
      "text/markdown; charset=utf-8"
    );
  });
});
