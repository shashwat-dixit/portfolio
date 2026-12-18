import { test } from "node:test";
import assert from "node:assert/strict";
import { slugify, tagHref } from "./tags.ts";

test("slugify lowercases and replaces spaces with dashes", () => {
  assert.equal(slugify("System Design"), "system-design");
  assert.equal(slugify("  Go  "), "go");
  assert.equal(slugify("system-design"), "system-design");
});

test("tagHref builds the tag page path from a name or a slug", () => {
  assert.equal(tagHref("System Design"), "/blog/tag/system-design");
  assert.equal(tagHref("go"), "/blog/tag/go");
});

test("tagHref encodes unsafe characters in the slug", () => {
  assert.equal(tagHref("CI/CD"), "/blog/tag/ci%2Fcd");
  assert.equal(tagHref("C#"), "/blog/tag/c%23");
});
