import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });

export const config = {
  PORT: parseInt(process.env.PORT || process.env.SERVER_PORT || '3000', 10),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://root:rootpassword@localhost:27017/teams-rozklad?authSource=admin',
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  MINI_APP_URL: process.env.MINI_APP_URL || '',
  TEAMS_ICS_URL: process.env.TEAMS_ICS_URL || '',
  SYNC_INTERVAL_HOURS: parseInt(process.env.SYNC_INTERVAL_HOURS || '4', 10),
  SYNC_WEEKS_BACK: parseInt(process.env.SYNC_WEEKS_BACK || '2', 10),
  SYNC_WEEKS_FORWARD: parseInt(process.env.SYNC_WEEKS_FORWARD || '8', 10),
  PYTHON_BIN: process.env.PYTHON_BIN || 'python',
};

if (!config.TELEGRAM_BOT_TOKEN) {
  throw new Error('TELEGRAM_BOT_TOKEN is required');
}
