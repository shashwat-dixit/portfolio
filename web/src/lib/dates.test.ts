import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDay, formatMonthYear, isoDate, validIso } from "./dates.ts";

test("formatMonthYear formats in UTC", () => {
  assert.equal(formatMonthYear("2026-01-05T00:00:00Z"), "Jan 2026");
});

test("formatMonthYear does not move a date across a month edge for a west-of-UTC reader", () => {
  assert.equal(formatMonthYear("2026-02-01T00:30:00Z"), "Feb 2026");
});

test("formatDay formats day, short month and year in UTC", () => {
  assert.equal(formatDay("2025-06-11T00:00:00Z"), "11 Jun 2025");
  assert.equal(formatDay("2025-06-11T23:59:59Z"), "11 Jun 2025");
});

test("isoDate returns YYYY-MM-DD in UTC", () => {
  assert.equal(isoDate("2025-06-11T23:59:59Z"), "2025-06-11");
  assert.equal(isoDate("2026-01-05T00:00:00Z"), "2026-01-05");
});

test("formatDay uses the same month names as formatMonthYear", () => {
  assert.equal(formatDay("2026-09-05T00:00:00Z"), "5 Sep 2026");
  assert.equal(formatMonthYear("2026-09-05T00:00:00Z"), "Sep 2026");
});

test("validIso returns undefined for a missing or invalid date", () => {
  assert.equal(validIso(null), undefined);
  assert.equal(validIso(undefined), undefined);
  assert.equal(validIso(""), undefined);
  assert.equal(validIso("not a date"), undefined);
  assert.equal(validIso("2026-01-05T00:00:00Z"), "2026-01-05T00:00:00.000Z");
});
