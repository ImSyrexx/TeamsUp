/** Date helpers for Kyiv time, independent of the server's own time zone. */

const TIME_ZONE = 'Europe/Kyiv';
const DAY_MS = 24 * 60 * 60_000;

const dateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
});
const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

/** "2026-09-01" */
export function kyivDate(at: Date): string {
  return dateFormat.format(at);
}

/** "08:30" */
export function kyivTime(at: Date): string {
  return timeFormat.format(at);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** 0 is Sunday. */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function mondayOf(date: string): string {
  return addDays(date, -((weekday(date) + 6) % 7));
}

/** The moment when the given date starts in Kyiv, with daylight saving time. */
export function kyivMidnight(date: string): Date {
  const utcMidnight = new Date(`${date}T00:00:00Z`);
  const local = Date.parse(`${kyivDate(utcMidnight)}T${kyivTime(utcMidnight)}:00Z`);
  return new Date(utcMidnight.getTime() - (local - utcMidnight.getTime()));
}

export function isDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}
