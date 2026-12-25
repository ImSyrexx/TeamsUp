import { Response, Router } from 'express';
import { Error as MongooseError, isValidObjectId, Types } from 'mongoose';
import type { UserSettings } from '@shared/core';
import { UserModel } from '../db/models/User';
import { touchUser } from '../db/users';
import { runSync } from '../jobs/syncCalendar';
import { TelegramAuthRequest, validateInitData } from '../middleware/telegramAuth';

export const meRouter = Router();

meRouter.use(validateInitData);

const EDITABLE_SETTINGS: (keyof UserSettings)[] = [
  'notificationsEnabled', 'reminderMinutes', 'lessonStartNotify',
  'quietHoursEnabled', 'quietHoursStart', 'quietHoursEnd',
  'autoRefresh', 'showSaturday', 'theme',
];

// POST /api/me/register — called every time the Mini App opens
meRouter.post('/register', async (req: TelegramAuthRequest, res) => {
  try {
    const user = await touchUser(req.telegramId!, req.telegramUsername ?? null);
    res.json({ telegramId: user.telegramId, settings: user.settings });
  } catch (err) {
    console.error('register error', err);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// PATCH /api/me/settings
meRouter.patch('/settings', async (req: TelegramAuthRequest, res) => {
  try {
    const user = await touchUser(req.telegramId!, req.telegramUsername ?? null);
    for (const key of EDITABLE_SETTINGS) {
      if (req.body?.[key] !== undefined) user.set(`settings.${key}`, req.body[key]);
    }
    await user.save();
    res.json(user.settings);
  } catch (err) {
    if (err instanceof MongooseError.ValidationError) {
      res.status(400).json({ error: 'Invalid settings' });
      return;
    }
    console.error('patch settings error', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

async function setReminder(req: TelegramAuthRequest, res: Response, enabled: boolean) {
  if (!isValidObjectId(req.params.lessonId)) {
    res.status(400).json({ error: 'Invalid lesson id' });
    return;
  }
  try {
    const lessonId = new Types.ObjectId(req.params.lessonId);
    const user = await touchUser(req.telegramId!, req.telegramUsername ?? null);
    const reminder = user.settings.reminders.find((r) => r.lessonId.toString() === lessonId.toString());
    if (reminder) reminder.enabled = enabled;
    else user.settings.reminders.push({ lessonId, enabled });
    await user.save();
    res.json({ enabled });
  } catch (err) {
    console.error('reminder error', err);
    res.status(500).json({ error: 'Failed to update reminder' });
  }
}

// POST and DELETE /api/me/reminders/:lessonId
meRouter.post('/reminders/:lessonId', (req, res) => setReminder(req, res, true));
meRouter.delete('/reminders/:lessonId', (req, res) => setReminder(req, res, false));

// POST /api/me/sync — the parser output stays in the server log
meRouter.post('/sync', async (_req, res) => {
  const ok = await runSync();
  res.status(ok ? 200 : 503).json(ok ? { ok } : { error: 'Calendar sync is not available now' });
});
