// JSON-LD (schema.org) for search engines (approach doc D4). Every builder is a pure function: the
// pages pass in DATA and the site URL. No `@/` imports: node tests import this file directly.
import { validIso } from "./dates.ts";

type Thing = Record<string, unknown>;

export type PersonInput = {
  siteUrl: string;
  name: string;
  description: string;
  jobTitle: string;
  image?: string;
  employer?: { name: string; url: string };
  school?: { name: string; url: string };
  locality?: string;
  country?: string;
  /** Profile URLs only (no mailto:). */
  sameAs: string[];
  knowsAbout: string[];
};

export type PostInput = {
  siteUrl: string;
  slug: string;
  title: string;
  description?: string;
  date?: string | null;
  updated?: string | null;
  tags?: string[];
  image: string;
  authorName: string;
  readingTime?: number;
};

const origin = (siteUrl: string) => siteUrl.replace(/\/$/, "");
export const personId = (siteUrl: string) => `${origin(siteUrl)}/#person`;
export const websiteId = (siteUrl: string) => `${origin(siteUrl)}/#website`;
export const blogId = (siteUrl: string) => `${origin(siteUrl)}/blog#blog`;

/** Absolute URL for a site path. Absolute URLs pass through. */
export function absoluteUrl(siteUrl: string, path: string): string {
  return /^https?:\/\//.test(path) ? path : `${origin(siteUrl)}${path.startsWith("/") ? "" : "/"}${path}`;
}

export function personJsonLd(p: PersonInput): Thing {
  const site = origin(p.siteUrl);
  const person: Thing = {
    "@type": "Person",
    "@id": personId(site),
    name: p.name,
    url: `${site}/`,
    description: p.description,
    jobTitle: p.jobTitle,
    sameAs: p.sameAs.filter((u) => /^https?:\/\//.test(u)),
    knowsAbout: p.knowsAbout,
  };
  if (p.image) person.image = absoluteUrl(site, p.image);
  if (p.employer) person.worksFor = { "@type": "Organization", name: p.employer.name, url: p.employer.url };
  if (p.school) person.alumniOf = { "@type": "CollegeOrUniversity", name: p.school.name, url: p.school.url };
  if (p.locality || p.country) {
    person.address = {
      "@type": "PostalAddress",
      ...(p.locality ? { addressLocality: p.locality } : {}),
      ...(p.country ? { addressCountry: p.country } : {}),
    };
  }
  return person;
}

export function websiteJsonLd(siteUrl: string, name: string, description: string): Thing {
  const site = origin(siteUrl);
  return {
    "@type": "WebSite",
    "@id": websiteId(site),
    url: `${site}/`,
    name,
    description,
    inLanguage: "en",
    publisher: { "@id": personId(site) },
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]): Thing {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: item.url })),
  };
}

export function blogPostingJsonLd(p: PostInput): Thing {
  const site = origin(p.siteUrl);
  const url = `${site}/blog/${encodeURIComponent(p.slug)}`;
  const published = validIso(p.date);
  const modified = validIso(p.updated) ?? published;
  const post: Thing = {
    "@type": "BlogPosting",
    "@id": `${url}#article`,
    url,
    mainEntityOfPage: url,
    // Google shows up to 110 characters of a headline.
    headline: p.title.length > 110 ? `${p.title.slice(0, 109)}…` : p.title,
    name: p.title,
    image: absoluteUrl(site, p.image),
    author: { "@type": "Person", "@id": personId(site), name: p.authorName, url: `${site}/` },
    publisher: { "@id": personId(site) },
    isPartOf: { "@type": "Blog", "@id": blogId(site), url: `${site}/blog` },
    inLanguage: "en",
  };
  if (p.description?.trim()) post.description = p.description.trim();
  if (published) post.datePublished = published;
  if (modified) post.dateModified = modified;
  if (p.tags?.length) post.keywords = p.tags.join(", ");
  if (p.readingTime && p.readingTime > 0) post.timeRequired = `PT${Math.round(p.readingTime)}M`;
  return post;
}

export function blogCollectionJsonLd(
  siteUrl: string,
  page: { url: string; name: string; description: string },
  posts: { slug: string; title: string }[],
): Thing {
  const site = origin(siteUrl);
  return {
    "@type": "CollectionPage",
    "@id": `${page.url}#page`,
    url: page.url,
    name: page.name,
    description: page.description,
    isPartOf: { "@id": websiteId(site) },
    about: { "@type": "Blog", "@id": blogId(site), url: `${site}/blog`, author: { "@id": personId(site) } },
    mainEntity: {
      "@type": "ItemList",
      itemListElement: posts.map((post, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `${site}/blog/${encodeURIComponent(post.slug)}`,
        name: post.title,
      })),
    },
  };
}

/** One JSON-LD document with every node in a @graph. */
export function jsonLdGraph(...nodes: Thing[]): Thing {
  return { "@context": "https://schema.org", "@graph": nodes };
}

/**
 * The text for a <script type="application/ld+json"> element. `<` becomes <, so a title that
 * contains "</script>" cannot close the element. JSON parsers read < as "<".
 */
export function serializeJsonLd(doc: Thing): string {
  return JSON.stringify(doc).replace(/</g, "\\u003c");
}
