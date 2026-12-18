import { CONFIG } from "@/data/config";

const BASE_URL = CONFIG.api.baseUrl;

export interface PostSummary {
  slug: string;
  title: string;
  description: string;
  cover: string;
  status: "published" | "draft";
  readingTime: number;
  tags: string[];
  date: string;
}

export interface Post {
  slug: string;
  title: string;
  description: string;
  contentHtml: string;
  contentMd?: string;
  tags: string[];
  date: string;
  updated: string;
  cover: string;
  readingTime: number;
  author: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PostListResponse {
  posts: PostSummary[];
  pagination: Pagination;
}

export interface Tag {
  id: number;
  name: string;
  slug: string;
  count: number;
}

export interface TagsResponse {
  tags: Tag[];
}

async function fetchAPI<T>(path: string): Promise<T> {
  const url = `${BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: { "Accept": "application/json" },
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error(`API error: ${res.status} ${res.statusText} for ${url}`);
  }

  return res.json() as Promise<T>;
}

export async function getPosts(
  options: { tag?: string; page?: number; limit?: number; includeDrafts?: boolean } = {}
): Promise<PostListResponse> {
  const params = new URLSearchParams();
  if (options.tag) params.set("tag", options.tag);
  if (options.page) params.set("page", String(options.page));
  if (options.limit) params.set("limit", String(options.limit));
  if (options.includeDrafts) params.set("drafts", "true");

  const query = params.toString();
  return fetchAPI<PostListResponse>(`/api/posts${query ? `?${query}` : ""}`);
}

export async function getPostBySlug(slug: string): Promise<Post> {
  return fetchAPI<Post>(`/api/posts/${slug}`);
}

export async function getTags(): Promise<TagsResponse> {
  return fetchAPI<TagsResponse>("/api/tags");
}

export async function getAllPosts(): Promise<PostSummary[]> {
  const posts: PostSummary[] = [];
  let page = 1;
  let totalPages = 1;

  do {
    const resp = await getPosts({ page, limit: 100 });
    posts.push(...resp.posts);
    totalPages = resp.pagination.totalPages;
    page += 1;
  } while (page <= totalPages);

  return posts;
}

/** `getAllPosts()` with a cap, so an optional list (pills, previous and next) never holds the page (D6). */
export function allPostsWithin(ms: number): Promise<PostSummary[]> {
  let timer: ReturnType<typeof setTimeout>;
  const cap = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`getAllPosts exceeded ${ms} ms`)), ms);
  });
  return Promise.race([getAllPosts(), cap]).finally(() => clearTimeout(timer));
}
