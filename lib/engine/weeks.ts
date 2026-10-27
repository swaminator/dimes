/** Scoring weeks run Monday–Sunday (RULEBOOK §2). Dates are YYYY-MM-DD strings in NBA (Eastern) days. */

const DAY_MS = 24 * 60 * 60 * 1000;

function toDate(day: string) {
  return new Date(`${day}T00:00:00Z`);
}

function toDay(date: Date) {
  return date.toISOString().slice(0, 10);
}

/** The Monday that starts the week containing `day`. */
export function weekStart(day: string): string {
  const date = toDate(day);
  const sinceMonday = (date.getUTCDay() + 6) % 7;
  return toDay(new Date(date.getTime() - sinceMonday * DAY_MS));
}

/** The Sunday that ends the week starting on `monday`. */
export function weekEnd(monday: string): string {
  return toDay(new Date(toDate(monday).getTime() + 6 * DAY_MS));
}
