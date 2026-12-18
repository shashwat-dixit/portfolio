// Many posts open with the description as an italic paragraph followed by a rule. The post header
// already shows the description, so drop that opening when it repeats the description.
// No `@/` imports: node tests import this file directly.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", mdash: "—", ndash: "–", hellip: "…", nbsp: " " };

function plain(html: string): string {
  return html
    .replace(/<[^>]+>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) =>
      e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : (ENTITIES[e.toLowerCase()] ?? m),
    )
    .replace(/[\W_]+/gu, " ")
    .trim()
    .toLowerCase();
}

export function dropRepeatedLead(html: string, description: string): string {
  const m = html.match(/^\s*<p>\s*<em>([\s\S]*?)<\/em>\s*<\/p>\s*(<hr\s*\/?>)?/i);
  const desc = plain(description);
  if (!m || !desc) return html;
  const lead = plain(m[1]);
  return lead === desc || lead.startsWith(desc) ? html.slice(m[0].length) : html;
}
