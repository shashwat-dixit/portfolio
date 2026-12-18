import { test } from "node:test";
import assert from "node:assert/strict";
import { wrapTables } from "./tables.ts";

test("wraps each table in a scroll box", () => {
  const out = wrapTables("<p>a</p><table><tr><td>1</td></tr></table><table class=\"x\"></table>");
  assert.equal(out, '<p>a</p><div class="tablewrap" tabindex="0" role="region" aria-label="Table"><table><tr><td>1</td></tr></table></div><div class="tablewrap" tabindex="0" role="region" aria-label="Table"><table class="x"></table></div>');
});

test("leaves html without tables alone", () => {
  assert.equal(wrapTables("<p>no tables</p>"), "<p>no tables</p>");
});
