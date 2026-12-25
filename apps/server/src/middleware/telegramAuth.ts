import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { safeEqual } from '../lib/icsLink';

export interface TelegramAuthRequest extends Request {
  telegramId?: number;
  telegramUsername?: string | null;
}

interface ParsedInitData {
  telegramId: number;
  username: string | null;
  authDate: number;
}

export function parseAndVerifyInitData(initDataRaw: string, botToken: string): ParsedInitData | null {
  const params = new URLSearchParams(initDataRaw);
  const receivedHash = params.get('hash');
  if (!receivedHash) return null;
  params.delete('hash');

  const dataCheckString = Array.from(params.entries())
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join('\n');

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computedHash = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');
  if (!safeEqual(computedHash, receivedHash)) return null;

  const authDate = Number(params.get('auth_date'));
  const userRaw = params.get('user');
  if (!userRaw) return null;

  const user = JSON.parse(userRaw) as { id: number; username?: string };
  return {
    telegramId: user.id,
    username: user.username ?? null,
    authDate,
  };
}

const MAX_AGE_SECONDS = 24 * 60 * 60;

export function validateInitData(
  req: TelegramAuthRequest,
  res: Response,
  next: NextFunction,
): void {
  const initData = req.header('x-telegram-init-data');
  if (!initData) {
    res.status(401).json({ error: 'Missing x-telegram-init-data header' });
    return;
  }

  const parsed = parseAndVerifyInitData(initData, config.TELEGRAM_BOT_TOKEN);
  if (!parsed) {
    res.status(401).json({ error: 'Invalid initData signature' });
    return;
  }

  const ageSec = Math.floor(Date.now() / 1000) - parsed.authDate;
  if (!(ageSec <= MAX_AGE_SECONDS)) {
    res.status(401).json({ error: 'initData expired' });
    return;
  }

  req.telegramId = parsed.telegramId;
  req.telegramUsername = parsed.username;
  next();
}
