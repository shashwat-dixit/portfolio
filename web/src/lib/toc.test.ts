import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeEntities, extractToc } from "./toc.ts";

test("extractToc decodes the entities the backend writes, once", () => {
  const html = [
    '<h2 id="what-i-wish-id-known-on-day-1">What I Wish I&rsquo;d Known on Day 1</h2>',
    '<h3 id="2-small-revisions--large-revisions">2. Small revisions &gt; large revisions</h3>',
    '<h3 id="the-naive-solution-dont-do-this">The Naive Solution (Don&rsquo;t Do This)</h3>',
  ].join("\n<p>text</p>\n");
  assert.deepEqual(extractToc(html), [
    { id: "what-i-wish-id-known-on-day-1", text: "What I Wish I’d Known on Day 1", level: 2 },
    { id: "2-small-revisions--large-revisions", text: "2. Small revisions > large revisions", level: 3 },
    { id: "the-naive-solution-dont-do-this", text: "The Naive Solution (Don’t Do This)", level: 3 },
  ]);
});

test("extractToc strips inline tags", () => {
  const html = '<h2 id="use-x">Use <code>x</code> and <em>y</em></h2>';
  assert.deepEqual(extractToc(html), [{ id: "use-x", text: "Use x and y", level: 2 }]);
});

test("extractToc does not decode twice", () => {
  assert.equal(extractToc('<h2 id="a">A &amp;lt; B</h2>')[0].text, "A &lt; B");
  // markup written as text stays text, it is not stripped after decoding
  assert.equal(extractToc('<h2 id="a">Use &lt;b&gt; here</h2>')[0].text, "Use <b> here");
});

test("extractToc skips headings without an id and other levels", () => {
  const html = '<h2>No id</h2><h1 id="t">Title</h1><h4 id="d">Deep</h4><h2 id="ok">Kept</h2>';
  assert.deepEqual(extractToc(html), [{ id: "ok", text: "Kept", level: 2 }]);
});

test("extractToc keeps document order and the level of each heading", () => {
  const html = '<h2 id="a">A</h2><h3 id="b">B</h3><h2 id="c">C</h2>';
  assert.deepEqual(extractToc(html).map((i) => [i.id, i.level]), [["a", 2], ["b", 3], ["c", 2]]);
});

test("extractToc returns an empty list for a post with no h2 or h3", () => {
  assert.deepEqual(extractToc("<p>Just a paragraph.</p>"), []);
});

test("decodeEntities handles named, decimal and hex entities", () => {
  assert.equal(
    decodeEntities("&lsquo;a&rsquo; &ldquo;b&rdquo; &mdash; &ndash; &hellip; &amp; &lt; &gt; &quot; &#39; &#8217; &#x2019;"),
    "‘a’ “b” — – … & < > \" ' ’ ’",
  );
});

test("decodeEntities leaves unknown names and bad numbers as written", () => {
  assert.equal(decodeEntities("&nope; &#0; &#xD800; &#99999999;"), "&nope; &#0; &#xD800; &#99999999;");
});
