// Maps DATA and posts onto the JSON-LD builders (approach doc D4). Each field is chosen on purpose:
// DATA has display text ("SDE-1, since June 2026") and a mailto: link that do not belong in JSON-LD.
import { CONFIG } from "@/data/config";
import { DATA } from "@/data/resume";
import type { Post, PostSummary } from "@/lib/api";
import { blogPostOgImagePath } from "@/lib/og";
import {
  blogCollectionJsonLd,
  blogPostingJsonLd,
  breadcrumbJsonLd,
  jsonLdGraph,
  personJsonLd,
  websiteJsonLd,
} from "@/lib/structured-data";

const site = CONFIG.site.url;

function person() {
  const { GitHub, LinkedIn, Twitter } = DATA.contact.social;
  const current = DATA.work.find((job) => !job.end) ?? DATA.work[0];
  const school = DATA.education[0];
  return personJsonLd({
    siteUrl: site,
    name: DATA.name,
    description: DATA.description,
    jobTitle: "Software Engineer",
    image: DATA.avatarUrl,
    employer: current ? { name: current.company, url: current.href } : undefined,
    school: school ? { name: school.school, url: school.href } : undefined,
    locality: "Bengaluru",
    country: "IN",
    sameAs: [GitHub.url, LinkedIn.url, Twitter.url, DATA.about.research.href ?? ""].filter(Boolean),
    knowsAbout: DATA.skillGroups.flatMap((group) => group.items.map((item) => item.name)),
  });
}

export function homeJsonLd() {
  return jsonLdGraph(person(), websiteJsonLd(site, DATA.name, DATA.description));
}

export function postJsonLd(post: Post) {
  const url = `${site}/blog/${encodeURIComponent(post.slug)}`;
  return jsonLdGraph(
    blogPostingJsonLd({
      siteUrl: site,
      slug: post.slug,
      title: post.title,
      description: post.description,
      date: post.date,
      updated: post.updated,
      tags: post.tags,
      image: blogPostOgImagePath(post.slug),
      authorName: post.author || DATA.name,
      readingTime: post.readingTime,
    }),
    breadcrumbJsonLd([
      { name: "Home", url: `${site}/` },
      { name: "Blog", url: `${site}/blog` },
      { name: post.title, url },
    ]),
  );
}

export function blogListJsonLd(page: { url: string; name: string; description: string }, posts: PostSummary[]) {
  return jsonLdGraph(
    blogCollectionJsonLd(site, page, posts),
    breadcrumbJsonLd([
      { name: "Home", url: `${site}/` },
      { name: "Blog", url: `${site}/blog` },
    ]),
  );
}
