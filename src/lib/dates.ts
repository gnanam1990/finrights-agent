/** Calendar maths on ISO dates (YYYY-MM-DD), in UTC so time zones never shift a day. */

const DAY_MS = 86_400_000;

function parse(iso: string): Date {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) throw new Error(`bad ISO date ${iso}`);
  return date;
}

export function addDays(iso: string, days: number): string {
  return new Date(parse(iso).getTime() + days * DAY_MS).toISOString().slice(0, 10);
}

/** Same calendar day `years` later; 29 February becomes 28 February in a non-leap year. */
export function addYears(iso: string, years: number): string {
  const date = parse(iso);
  const month = date.getUTCMonth();
  date.setUTCFullYear(date.getUTCFullYear() + years);
  if (date.getUTCMonth() !== month) date.setUTCDate(0);
  return date.toISOString().slice(0, 10);
}

/** Whole days from a to b; negative when b is earlier. */
export function daysBetween(a: string, b: string): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / DAY_MS);
}

const INDIA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });

/** Today's date in India, where the complaint deadlines apply. */
export function todayIso(now: Date = new Date()): string {
  return INDIA_DAY.format(now);
}

const LONG = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function formatDate(iso: string): string {
  return LONG.format(parse(iso));
}
