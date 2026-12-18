// Wrap every <table> in the post HTML in a scroll box (`.tablewrap`), as the design's prose does.
// No `@/` imports: node tests import this file directly.
export function wrapTables(html: string): string {
  return html
    .replace(/<table(\s[^>]*)?>/gi, (m) => `<div class="tablewrap" tabindex="0" role="region" aria-label="Table">${m}`)
    .replace(/<\/table>/gi, "</table></div>");
}
