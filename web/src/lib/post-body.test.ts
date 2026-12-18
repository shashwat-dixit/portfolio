import { test } from "node:test";
import assert from "node:assert/strict";
import { dropRepeatedLead } from "./post-body.ts";

test("drops an italic opening that repeats the description, with its rule", () => {
  const html = "<p><em>From fixing undefined variables to decomposing a monolith &mdash; a career progression.</em></p>\n<hr>\n<h2 id=\"a\">A</h2>";
  assert.equal(dropRepeatedLead(html, "From fixing undefined variables to decomposing a monolith — a career progression."), "\n<h2 id=\"a\">A</h2>");
});

test("drops it when the description is a cut-short version of the opening", () => {
  const html = "<p><em>How to intercept the browser&rsquo;s native find dialog and implement scoped search within embedded content.</em></p><hr /><p>x</p>";
  assert.equal(dropRepeatedLead(html, "How to intercept the browser’s native find dialog and implement scoped search within"), "<p>x</p>");
});

test("keeps an italic opening that says something else", () => {
  const html = "<p><em>A note before we start.</em></p><hr><p>x</p>";
  assert.equal(dropRepeatedLead(html, "Practical patterns for N+1 queries"), html);
});

test("keeps a body that does not open with italics", () => {
  const html = "<p>Practical patterns for N+1 queries</p><p>x</p>";
  assert.equal(dropRepeatedLead(html, "Practical patterns for N+1 queries"), html);
});

test("a numeric reference outside Unicode does not throw", () => {
  const html = "<p><em>Bad &#x110000; ref</em></p><hr><p>x</p>";
  assert.equal(dropRepeatedLead("<p>No italic opening</p>", "Bad &#x110000; ref"), "<p>No italic opening</p>");
  assert.equal(dropRepeatedLead(html, "Bad &#x110000; ref"), "<p>x</p>");
});

test("keeps an opening that only shares a prefix with the description", () => {
  const html = "<p><em>Caches fail when eviction is disabled.</em></p><hr><p>x</p>";
  assert.equal(dropRepeatedLead(html, "Cache"), html);
});

test("keeps an opening when a short description matches only its first words", () => {
  const html = "<p><em>Cache misses happen when the working set outgrows memory.</em></p><hr><p>x</p>";
  assert.equal(dropRepeatedLead(html, "Cache misses"), html);
});

test("keeps an opening when the description is a finished sentence of its own", () => {
  const html = "<p><em>Redis locks stop double booking. Here is how we tuned the TTL for slow jobs.</em></p><hr><p>x</p>";
  assert.equal(dropRepeatedLead(html, "Redis locks stop double booking."), html);
});
