import { Telegraf } from 'telegraf';
import { config } from '../config';
import { setupHandlers } from './handlers';
import { startReminderCron } from './reminders';

export function createBot(): Telegraf {
  const bot = new Telegraf(config.TELEGRAM_BOT_TOKEN);

  setupHandlers(bot);
  startReminderCron(bot);

  bot.catch((err) => {
    console.error('Telegraf error:', err);
  });

  return bot;
}
