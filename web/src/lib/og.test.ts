import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { OG_VERSION, blogOgImagePath, blogPostOgImagePath, homeOgImagePath } from "./og.ts";

describe("share image paths", () => {
  it("adds the version to every path", () => {
    assert.equal(homeOgImagePath(), `/og.png?v=${OG_VERSION}`);
    assert.equal(blogPostOgImagePath("a b"), `/og/blog/a%20b.png?v=${OG_VERSION}`);
    assert.equal(blogOgImagePath(), `/og/blog.png?v=${OG_VERSION}`);
  });

  it("encodes the title and description of an index card", () => {
    const url = new URL(blogOgImagePath("Posts tagged CI/CD", "Blog & more"), "https://x.dev");
    assert.equal(url.searchParams.get("title"), "Posts tagged CI/CD");
    assert.equal(url.searchParams.get("description"), "Blog & more");
    assert.equal(url.searchParams.get("v"), OG_VERSION);
  });
});
