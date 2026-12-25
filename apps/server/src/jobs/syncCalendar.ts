import { spawn } from 'child_process';
import path from 'path';
import cron from 'node-cron';
import { config } from '../config';
import { LessonModel } from '../db/models/Lesson';

const PARSER_PATH = path.resolve(__dirname, '../../../parser/teams_parser.py');

let isRunning = false;

export async function runSync(): Promise<boolean> {
  if (!config.TEAMS_ICS_URL) {
    console.log('[sync] TEAMS_ICS_URL not set — skipping');
    return false;
  }
  if (isRunning) {
    console.log('[sync] Previous sync still running — skipping');
    return false;
  }

  isRunning = true;
  const startedAt = Date.now();
  console.log('[sync] Starting calendar sync...');

  return new Promise((resolve) => {
    const args = [
      PARSER_PATH,
      '--prune',
      '--weeks-back', String(config.SYNC_WEEKS_BACK),
      '--weeks-forward', String(config.SYNC_WEEKS_FORWARD),
    ];

    const child = spawn(config.PYTHON_BIN, args, {
      // The parser reads TEAMS_ICS_URL and MONGODB_URI from the environment
      env: {
        ...process.env,
        TEAMS_ICS_URL: config.TEAMS_ICS_URL,
        MONGODB_URI: config.MONGODB_URI,
        PYTHONIOENCODING: 'utf-8',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    child.stdout.on('data', (buf) => {
      const text = buf.toString('utf8');
      text.split('\n').filter(Boolean).forEach((line: string) => console.log('[sync]', line));
    });
    child.stderr.on('data', (buf) => {
      const text = buf.toString('utf8');
      text.split('\n').filter(Boolean).forEach((line: string) => console.error('[sync:err]', line));
    });

    child.on('close', (code) => {
      isRunning = false;
      const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
      const ok = code === 0;
      console.log(`[sync] Finished in ${elapsed}s (exit ${code})`);
      resolve(ok);
    });

    child.on('error', (err) => {
      isRunning = false;
      console.error('[sync] Spawn error:', err.message);
      resolve(false);
    });
  });
}

export function startSyncCron(): void {
  if (!config.TEAMS_ICS_URL) {
    console.log('[sync] Skipping cron — no TEAMS_ICS_URL');
    return;
  }

  const hours = Math.max(1, config.SYNC_INTERVAL_HOURS);
  const expr = `0 */${hours} * * *`;
  console.log(`[sync] Scheduling calendar sync every ${hours}h (cron: ${expr})`);

  cron.schedule(expr, () => {
    runSync().catch((err) => console.error('[sync] Unhandled error:', err));
  });

  // On startup: if DB is empty or last sync was long ago, run immediately
  (async () => {
    try {
      const count = await LessonModel.estimatedDocumentCount();
      if (count === 0) {
        console.log('[sync] DB empty — running initial sync now');
        await runSync();
      } else {
        const latest = await LessonModel.findOne().sort({ syncedAt: -1 }).select('syncedAt').lean();
        const ageMs = latest?.syncedAt ? Date.now() - new Date(latest.syncedAt).getTime() : Infinity;
        if (ageMs > hours * 3600_000) {
          console.log('[sync] Last sync is stale — running now');
          await runSync();
        } else {
          const ageMin = Math.round(ageMs / 60_000);
          console.log(`[sync] Last sync was ${ageMin}min ago — waiting for next scheduled run`);
        }
      }
    } catch (err) {
      console.error('[sync] Startup check failed:', err);
    }
  })();
}
