// Date formatting shared by the server pages and the browser scripts. Always UTC, so a reader's
// time zone never changes a date. No `@/` imports: node tests import this file directly.

const MONTH_YEAR = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

// Day first ("11 Jun 2025"), but with en-US month names, so September is "Sep" everywhere
// (en-GB writes "Sept").
const DAY_PARTS = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-01-05T00:00:00Z" -> "Jan 2026" */
export function formatMonthYear(iso: string): string {
  return MONTH_YEAR.format(new Date(iso));
}

/** "2025-06-11T00:00:00Z" -> "11 Jun 2025" */
export function formatDay(iso: string): string {
  const parts = Object.fromEntries(DAY_PARTS.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day} ${parts.month} ${parts.year}`;
}

/** "2025-06-11T09:30:00Z" -> "2025-06-11" (the value for a `datetime` attribute) */
export function isoDate(iso: string): string {
  return new Date(iso).toISOString().slice(0, 10);
}

/**
 * The date as an ISO string, or undefined when it is missing or not a date. The backend sends
 * `date: null` when a post's front matter has no valid date, and leaves `updated` out when there is none.
 */
export function validIso(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? undefined : new Date(time).toISOString();
}
