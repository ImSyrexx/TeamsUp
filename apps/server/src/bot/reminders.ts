import cron from 'node-cron';
import { Telegraf } from 'telegraf';
import type { InlineKeyboardMarkup } from 'telegraf/types';
import { UserModel } from '../db/models/User';
import { LessonModel } from '../db/models/Lesson';
import { kyivTime } from '../lib/kyivTime';
import { escapeHtml, known } from '../lib/text';
import type { UserSettings } from '@shared/core';

export function isInQuietHours(settings: UserSettings, at: Date): boolean {
  if (!settings.quietHoursEnabled) return false;
  const timeStr = kyivTime(at);
  const { quietHoursStart: s, quietHoursEnd: e } = settings;
  return s < e ? timeStr >= s && timeStr < e : timeStr >= s || timeStr < e;
}

function isReminderEnabledForLesson(settings: UserSettings, lessonId: string): boolean {
  const entry = settings.reminders.find((r) => r.lessonId.toString() === lessonId);
  return entry?.enabled ?? true;
}

const LESSON_TYPE_LABEL: Record<string, string> = {
  lecture: 'Лекція',
  lab: 'Лабораторна',
  practice: 'Практична',
  consultation: 'Консультація',
};

type LessonDoc = {
  _id: unknown;
  title: string;
  type: string;
  start: Date;
  end: Date;
  teacher?: string | null;
  location?: string | null;
  teamsJoinUrl?: string | null;
  cancelled?: boolean;
};

function renderLessonBlock(lesson: LessonDoc): string {
  const typeLabel = LESSON_TYPE_LABEL[lesson.type] ?? '';
  const timeRange = `${kyivTime(new Date(lesson.start))}–${kyivTime(new Date(lesson.end))}`;
  const room = known(lesson.location);
  const location = room && room.toLowerCase() !== 'онлайн' ? `\n📍 ${escapeHtml(room)}` : '';
  const teacher = known(lesson.teacher) ? `\n👤 ${escapeHtml(lesson.teacher!)}` : '';
  return (
    `<b>${escapeHtml(lesson.title)}</b>` +
    (typeLabel ? `  ·  ${typeLabel}` : '') +
    `\n⏰ ${timeRange}` +
    location +
    teacher
  );
}

function buildMessage(
  lessons: LessonDoc[],
  header: string,
): { text: string; reply_markup?: InlineKeyboardMarkup } {
  const blocks = lessons.map(renderLessonBlock).join('\n\n');
  const text = `${header}\n\n${blocks}`;

  // Collect Teams URLs; if only one — button "Приєднатися", if several — one per lesson (short label)
  const withUrls = lessons.filter((l) => l.teamsJoinUrl);
  let reply_markup: InlineKeyboardMarkup | undefined;
  if (withUrls.length === 1) {
    reply_markup = {
      inline_keyboard: [[{ text: '📹 Приєднатися до зустрічі', url: withUrls[0].teamsJoinUrl! }]],
    };
  } else if (withUrls.length > 1) {
    reply_markup = {
      inline_keyboard: withUrls.map((l) => [
        { text: `📹 ${l.title.slice(0, 40)}`, url: l.teamsJoinUrl! },
      ]),
    };
  }
  return { text, reply_markup };
}

/**
 * Fetch lessons whose start falls into [tickStart + offsetMin, tickStart + offsetMin + 60s),
 * excluding cancelled.
 */
async function fetchLessonsInWindow(tickStart: Date, offsetMinutes: number): Promise<LessonDoc[]> {
  const windowStart = new Date(tickStart.getTime() + offsetMinutes * 60_000);
  const windowEnd = new Date(windowStart.getTime() + 60_000);
  return LessonModel.find({
    start: { $gte: windowStart, $lt: windowEnd },
    cancelled: { $ne: true },
  }).lean() as unknown as Promise<LessonDoc[]>;
}

/** Group lessons by their start-minute (rounded to minute in UTC). */
function groupBySameStart(lessons: LessonDoc[]): Map<number, LessonDoc[]> {
  const map = new Map<number, LessonDoc[]>();
  for (const l of lessons) {
    const key = Math.floor(new Date(l.start).getTime() / 60_000);
    if (!map.has(key)) map.set(key, []);
    map.get(key)!.push(l);
  }
  return map;
}

async function sendGroupedToUser(
  bot: Telegraf,
  user: { telegramId: number; settings: UserSettings },
  lessons: LessonDoc[],
  header: string,
  silent: boolean,
) {
  const allowed = lessons.filter((l) =>
    isReminderEnabledForLesson(user.settings, String(l._id)),
  );
  if (allowed.length === 0) return;
  const { text, reply_markup } = buildMessage(allowed, header);
  try {
    await bot.telegram.sendMessage(user.telegramId, text, {
      parse_mode: 'HTML',
      disable_notification: silent,
      reply_markup,
    });
  } catch (err: any) {
    console.warn(`[reminder] send to ${user.telegramId} failed: ${err?.message ?? err}`);
  }
}

async function processTick(bot: Telegraf, now: Date) {
  const tickStart = new Date(now);
  tickStart.setSeconds(0, 0);

  const users = await UserModel.find({ 'settings.notificationsEnabled': true }).lean();
  if (users.length === 0) return;

  // --- 1) Pre-lesson reminders (grouped by user's reminderMinutes) ---
  const byMinutes = new Map<number, typeof users>();
  for (const u of users) {
    const m = u.settings.reminderMinutes;
    if (!byMinutes.has(m)) byMinutes.set(m, []);
    byMinutes.get(m)!.push(u);
  }

  for (const [minutes, group] of byMinutes) {
    const lessons = await fetchLessonsInWindow(tickStart, minutes);
    if (lessons.length === 0) continue;
    const groups = groupBySameStart(lessons);

    for (const user of group) {
      const silent = isInQuietHours(user.settings, now);
      for (const bucket of groups.values()) {
        const header =
          bucket.length === 1
            ? `🔔 <b>Через ${minutes} хв</b>`
            : `🔔 <b>Через ${minutes} хв — ${bucket.length} пари</b>`;
        await sendGroupedToUser(bot, user, bucket, header, silent);
      }
    }
  }

  // --- 2) Lesson-start notifications (fires when a lesson starts now) ---
  const startUsers = users.filter((u) => u.settings.lessonStartNotify !== false);
  if (startUsers.length > 0) {
    const startingNow = await fetchLessonsInWindow(tickStart, 0);
    if (startingNow.length > 0) {
      const groups = groupBySameStart(startingNow);
      for (const user of startUsers) {
        const silent = isInQuietHours(user.settings, now);
        for (const bucket of groups.values()) {
          const header =
            bucket.length === 1
              ? `▶️ <b>Пара почалася</b>`
              : `▶️ <b>Почалися пари — ${bucket.length}</b>`;
          await sendGroupedToUser(bot, user, bucket, header, silent);
        }
      }
    }
  }
}

export function startReminderCron(bot: Telegraf): void {
  cron.schedule('* * * * *', () => {
    processTick(bot, new Date()).catch((err) => console.error('[reminder] tick failed:', err));
  });
  console.log('✓ Reminder cron started (every minute)');
}
