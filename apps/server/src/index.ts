import express from 'express';
import path from 'path';
import fs from 'fs';
import { connectDB } from './db/connect';
import { config } from './config';
import { apiRouter } from './api';
import { createBot } from './bot';
import { startSyncCron } from './jobs/syncCalendar';

const app = express();
const bot = createBot();

app.use(express.json());
app.use('/api', apiRouter);
app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Serve built web frontend if present (production). Path is relative to
// this file: apps/server/src → ../../web/dist
const WEB_DIST = path.resolve(__dirname, '../../web/dist');
if (fs.existsSync(WEB_DIST)) {
  app.use(express.static(WEB_DIST));
  app.get(/^(?!\/api|\/health).*/, (_req, res) => {
    res.sendFile(path.join(WEB_DIST, 'index.html'));
  });
  console.log(`✓ Serving web from ${WEB_DIST}`);
}

async function startServer() {
  await connectDB();

  app.listen(config.PORT, () => {
    console.log(`✓ Server running on port ${config.PORT}`);
  });

  bot.launch().catch((err) => console.error('Bot error:', err));
  console.log('✓ Bot started');

  startSyncCron();

  process.once('SIGINT', () => bot.stop('SIGINT'));
  process.once('SIGTERM', () => bot.stop('SIGTERM'));
}

startServer().catch(console.error);

export { app, bot };
