// Many posts open with the description as an italic paragraph followed by a rule. The post header
// already shows the description, so drop that opening when it repeats the description.
// No `@/` imports: node tests import this file directly.
import { decodeEntities } from "./toc.ts";

// A cut-short description: no closing punctuation, and it covers at least this share of the opening.
const MIN_CUT_SHARE = 0.6;

// Words only, lower case. decodeEntities leaves a bad numeric reference as text, so this never throws.
const plain = (html: string): string =>
  decodeEntities(html.replace(/<[^>]+>/g, ""))
    .replace(/[\W_]+/gu, " ")
    .trim()
    .toLowerCase();

export function dropRepeatedLead(html: string, description: string): string {
  const m = html.match(/^\s*<p>\s*<em>([\s\S]*?)<\/em>\s*<\/p>\s*(<hr\s*\/?>)?/i);
  if (!m) return html;
  const desc = plain(description);
  if (!desc) return html;
  const lead = plain(m[1]);
  if (lead === desc) return html.slice(m[0].length);
  // The writer cut the description short: it stops mid-sentence, ends on a whole word of the opening
  // and covers most of it. Any other shared prefix ("Cache" before "Caches fail…") keeps the opening.
  const cutShort =
    !/[.!?…]["'”’)]*\s*$/u.test(description.trim()) &&
    lead.startsWith(`${desc} `) &&
    desc.length >= lead.length * MIN_CUT_SHARE;
  return cutShort ? html.slice(m[0].length) : html;
}
