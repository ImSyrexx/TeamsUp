import crypto from 'crypto';
import { config } from '../config';

/**
 * Calendar files open in the system browser, which has no Telegram initData.
 * The Mini App therefore asks for a short-lived signed link.
 */
const LINK_TTL_SECONDS = 10 * 60;

export type IcsTarget = { kind: 'lesson' | 'dates'; value: string };

function sign({ kind, value }: IcsTarget, expires: number): string {
  const key = crypto.createHmac('sha256', 'ics-link').update(config.TELEGRAM_BOT_TOKEN).digest();
  return crypto.createHmac('sha256', key).update(`${kind}:${value}:${expires}`).digest('hex');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function createIcsPath(target: IcsTarget, now = Date.now()): string {
  const expires = Math.floor(now / 1000) + LINK_TTL_SECONDS;
  const query = new URLSearchParams({
    kind: target.kind, value: target.value, expires: String(expires), signature: sign(target, expires),
  });
  return `/api/ics/schedule.ics?${query}`;
}

export function verifyIcsQuery(query: Record<string, unknown>, now = Date.now()): IcsTarget | null {
  const { kind, value, expires, signature } = query;
  if ((kind !== 'lesson' && kind !== 'dates') || typeof value !== 'string' || typeof signature !== 'string') {
    return null;
  }
  const expiresAt = Number(expires);
  if (!(expiresAt > now / 1000)) return null;
  const target: IcsTarget = { kind, value };
  return safeEqual(signature, sign(target, expiresAt)) ? target : null;
}
