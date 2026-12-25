export function formatTime(date: Date): string {
  return date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit', hour12: false });
}

export function formatDateShort(date: Date): string {
  return date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
}

function capitalize(s: string): string {
  return s.charAt(0).toLocaleUpperCase('uk-UA') + s.slice(1);
}

export function formatWeekday(date: Date): string {
  return capitalize(date.toLocaleDateString('uk-UA', { weekday: 'long' }));
}

const MONTHS_GEN = ['січня','лютого','березня','квітня','травня','червня','липня','серпня','вересня','жовтня','листопада','грудня'];

export function formatDateFull(date: Date): string {
  const weekday = capitalize(date.toLocaleDateString('uk-UA', { weekday: 'long' }));
  return `${weekday}, ${date.getDate()} ${MONTHS_GEN[date.getMonth()]}`;
}

export function formatDateRange(from: Date, to: Date): string {
  const sameMonth = from.getMonth() === to.getMonth();
  const monthShort = to.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '');
  if (sameMonth) return `${from.getDate()}–${to.getDate()} ${monthShort}`;
  const fromMonth = from.toLocaleDateString('uk-UA', { month: 'short' }).replace('.', '');
  return `${from.getDate()} ${fromMonth} – ${to.getDate()} ${monthShort}`;
}

export function lessonStatus(
  now: Date,
  start: Date,
  end: Date
): { state: 'past' | 'live' | 'future'; minutesLeft?: number; progress?: number } {
  if (now >= end) return { state: 'past' };
  if (now < start) return { state: 'future' };
  const total = end.getTime() - start.getTime();
  const elapsed = now.getTime() - start.getTime();
  const minutesLeft = Math.max(1, Math.round((end.getTime() - now.getTime()) / 60000));
  return { state: 'live', minutesLeft, progress: elapsed / total };
}

export function pluralPari(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return 'пара';
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return 'пари';
  return 'пар';
}
