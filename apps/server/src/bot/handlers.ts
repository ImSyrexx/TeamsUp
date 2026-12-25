import { Context, Telegraf } from 'telegraf';
import { config } from '../config';
import { LessonModel } from '../db/models/Lesson';
import { touchUser } from '../db/users';
import { addDays, kyivDate, kyivMidnight, kyivTime, mondayOf, weekday } from '../lib/kyivTime';
import { escapeHtml, known } from '../lib/text';

const WEEKDAYS = ['Неділя', 'Понеділок', 'Вівторок', 'Середа', 'Четвер', 'Пʼятниця', 'Субота'];
const MONTHS_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const TYPE_LABEL: Record<string, string> = { lecture: 'Лекція', lab: 'Лаб', practice: 'Пр', consultation: 'Конс' };

function formatLesson(l: {
  title: string;
  type: string;
  start: Date;
  end: Date;
  location?: string | null;
  teacher?: string | null;
  cancelled?: boolean;
}): string {
  const time = `${kyivTime(l.start)}–${kyivTime(l.end)}`;
  const type = TYPE_LABEL[l.type] ?? '';
  const location = known(l.location);
  const room = location && location.toLowerCase() !== 'онлайн' ? ` · ${escapeHtml(location)}` : '';
  const cancelled = l.cancelled ? '  <i>(скасовано)</i>' : '';
  const title = l.cancelled ? `<s>${escapeHtml(l.title)}</s>` : `<b>${escapeHtml(l.title)}</b>`;
  return `⏰ <code>${time}</code>  ${type ? `[${type}] ` : ''}${title}${cancelled}${room}`;
}

function miniAppKeyboard() {
  if (!config.MINI_APP_URL) return undefined;
  return { inline_keyboard: [[{ text: '📱 Відкрити Розклад', web_app: { url: config.MINI_APP_URL } }]] };
}

function dateLabel(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${WEEKDAYS[weekday(date)]}, ${day} ${MONTHS_GEN[month - 1]}`;
}

function findLessons(from: string, to: string) {
  return LessonModel.find({ start: { $gte: kyivMidnight(from), $lt: kyivMidnight(to) } }).sort({ start: 1 }).lean();
}

async function sendToday(ctx: Context) {
  const today = kyivDate(new Date());
  const lessons = await findLessons(today, addDays(today, 1));
  const body = lessons.length ? lessons.map(formatLesson).join('\n\n') : 'Пар на сьогодні немає.';
  await ctx.reply(`📅 <b>${dateLabel(today)}</b>\n\n${body}`, {
    parse_mode: 'HTML',
    reply_markup: miniAppKeyboard(),
  });
}

async function sendWeek(ctx: Context) {
  const monday = mondayOf(kyivDate(new Date()));
  const lessons = await findLessons(monday, addDays(monday, 7));

  const byDay = new Map<string, string[]>();
  for (const lesson of lessons) {
    const day = kyivDate(lesson.start);
    byDay.set(day, [...(byDay.get(day) ?? []), formatLesson(lesson)]);
  }
  const text = [...byDay]
    .map(([day, lines]) => `<b>📅 ${dateLabel(day)}</b>\n${lines.join('\n')}`)
    .join('\n\n');
  await ctx.reply(text || '📭 Пар на цей тиждень немає.', {
    parse_mode: 'HTML',
    reply_markup: miniAppKeyboard(),
  });
}

export function setupHandlers(bot: Telegraf<Context>): void {
  bot.command('start', async (ctx) => {
    try {
      await touchUser(ctx.from.id, ctx.from.username ?? null);
    } catch (err) {
      console.error('user upsert failed:', err);
    }
    await ctx.reply('👋 Вітаю! Тут ваш розклад і нагадування про пари.', {
      reply_markup: miniAppKeyboard(),
    });
  });

  bot.command('today', async (ctx) => {
    try { await sendToday(ctx); } catch (err) { console.error('/today failed:', err); await ctx.reply('⚠️ Не вдалося отримати розклад.'); }
  });

  bot.command('week', async (ctx) => {
    try { await sendWeek(ctx); } catch (err) { console.error('/week failed:', err); await ctx.reply('⚠️ Не вдалося отримати розклад.'); }
  });

  // Register the command menu shown in Telegram's bot UI
  bot.telegram.setMyCommands([
    { command: 'start', description: 'Відкрити Mini App' },
    { command: 'today', description: 'Розклад на сьогодні' },
    { command: 'week', description: 'Розклад на тиждень' },
  ]).catch((err) => console.warn('setMyCommands failed:', err?.message ?? err));
}
