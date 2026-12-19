import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  absoluteUrl,
  blogCollectionJsonLd,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  jsonLdGraph,
  personJsonLd,
  serializeJsonLd,
  websiteJsonLd,
} from "./structured-data.ts";

const SITE = "https://shashwatdixit.com";

describe("personJsonLd", () => {
  const person = personJsonLd({
    siteUrl: `${SITE}/`,
    name: "Shashwat Dixit",
    description: "Software engineer.",
    jobTitle: "Software Engineer",
    image: "/avatar.jpg",
    employer: { name: "Interview Kickstart", url: "https://interviewkickstart.com" },
    school: { name: "NMIT", url: "https://nmit.ac.in" },
    locality: "Bengaluru",
    country: "IN",
    sameAs: ["https://github.com/shashwat-dixit", "mailto:me@example.com"],
    knowsAbout: ["Go"],
  });

  it("drops mailto: links from sameAs", () => {
    assert.deepEqual(person.sameAs, ["https://github.com/shashwat-dixit"]);
  });

  it("makes the image absolute and links the employer, school and place", () => {
    assert.equal(person.image, `${SITE}/avatar.jpg`);
    assert.equal(person["@id"], `${SITE}/#person`);
    assert.deepEqual(person.worksFor, { "@type": "Organization", name: "Interview Kickstart", url: "https://interviewkickstart.com" });
    assert.equal((person.alumniOf as { name: string }).name, "NMIT");
    assert.deepEqual(person.address, { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" });
  });
});

describe("blogPostingJsonLd", () => {
  const base = { siteUrl: SITE, slug: "a b", title: "Title", image: "/og/blog/a%20b.png?v=2", authorName: "Shashwat Dixit" };

  it("uses the post date and falls back to it for dateModified", () => {
    const post = blogPostingJsonLd({ ...base, date: "2026-01-05T00:00:00Z", tags: ["Go", "CI/CD"], readingTime: 9 });
    assert.equal(post.datePublished, "2026-01-05T00:00:00.000Z");
    assert.equal(post.dateModified, "2026-01-05T00:00:00.000Z");
    assert.equal(post.keywords, "Go, CI/CD");
    assert.equal(post.timeRequired, "PT9M");
    assert.equal(post.url, `${SITE}/blog/a%20b`);
    assert.equal(post.image, `${SITE}/og/blog/a%20b.png?v=2`);
  });

  it("uses updated for dateModified when the post has it", () => {
    const post = blogPostingJsonLd({ ...base, date: "2026-01-05T00:00:00Z", updated: "2026-02-01T00:00:00Z" });
    assert.equal(post.dateModified, "2026-02-01T00:00:00.000Z");
  });

  it("leaves the dates out for a null or invalid date", () => {
    const post = blogPostingJsonLd({ ...base, date: null, updated: "not a date" });
    assert.equal("datePublished" in post, false);
    assert.equal("dateModified" in post, false);
  });

  it("cuts a headline longer than 110 characters", () => {
    const post = blogPostingJsonLd({ ...base, title: "x".repeat(130) });
    assert.equal((post.headline as string).length, 110);
    assert.equal((post.name as string).length, 130);
  });
});

describe("serializeJsonLd", () => {
  it("escapes < so a title cannot close the script element", () => {
    const text = serializeJsonLd(jsonLdGraph(blogPostingJsonLd({
      siteUrl: SITE, slug: "x", title: "</script><script>alert(1)</script>", image: "/og.png", authorName: "A",
    })));
    assert.equal(text.includes("<"), false);
    assert.match(text, /\\u003c\/script>/);
    assert.equal((JSON.parse(text)["@graph"][0] as { name: string }).name, "</script><script>alert(1)</script>");
  });
});

describe("other nodes", () => {
  it("numbers breadcrumb items from 1", () => {
    const crumbs = breadcrumbJsonLd([{ name: "Home", url: `${SITE}/` }, { name: "Blog", url: `${SITE}/blog` }]);
    assert.deepEqual((crumbs.itemListElement as { position: number }[]).map((i) => i.position), [1, 2]);
  });

  it("lists the posts of a blog page", () => {
    const page = blogCollectionJsonLd(SITE, { url: `${SITE}/blog`, name: "Blog", description: "d" }, [{ slug: "one", title: "One" }]);
    const list = (page.mainEntity as { itemListElement: { url: string }[] }).itemListElement;
    assert.equal(list[0].url, `${SITE}/blog/one`);
  });

  it("points the website publisher at the person", () => {
    assert.deepEqual(websiteJsonLd(SITE, "n", "d").publisher, { "@id": `${SITE}/#person` });
  });

  it("keeps absolute URLs and joins site paths", () => {
    assert.equal(absoluteUrl(SITE, "https://x.dev/a"), "https://x.dev/a");
    assert.equal(absoluteUrl(`${SITE}/`, "og.png"), `${SITE}/og.png`);
  });
});
