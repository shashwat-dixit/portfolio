// Contents list for a post: the h2 and h3 headings of the backend's HTML (goldmark gives each an id).
// No `@/` imports: node tests import this file directly.

export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“",
  mdash: "—", ndash: "–", hellip: "…", nbsp: " ",
  laquo: "«", raquo: "»", middot: "·", times: "×",
  rarr: "→", larr: "←", copy: "©", reg: "®", trade: "™", deg: "°",
};

/** Decode HTML entities in one pass. An unknown name or a bad number stays as written. */
export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);/gi, (whole, body: string) => {
    if (body[0] === "#") {
      const code = body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10);
      const ok = Number.isInteger(code) && code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
      return ok ? String.fromCodePoint(code) : whole;
    }
    return NAMED[body] ?? NAMED[body.toLowerCase()] ?? whole;
  });
}

/** The h2 and h3 headings that carry an id, in document order. Text is plain: tags stripped, entities decoded once. */
export function extractToc(html: string): TocItem[] {
  const items: TocItem[] = [];
  const re = /<h([23])\b([^>]*)>([\s\S]*?)<\/h\1>/gi;
  for (const m of html.matchAll(re)) {
    const idMatch = /\sid\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(` ${m[2]}`);
    const rawId = idMatch?.[1] ?? idMatch?.[2];
    if (!rawId) continue;
    // strip the inline tags first, then decode once, so "&lt;b&gt;" stays the text "<b>"
    const text = decodeEntities(m[3].replace(/<[^>]*>/g, "")).replace(/\s+/g, " ").trim();
    if (!text) continue;
    items.push({ id: decodeEntities(rawId), text, level: m[1] === "2" ? 2 : 3 });
  }
  return items;
}
