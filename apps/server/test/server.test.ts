import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

const BOT_TOKEN = '123456:test-token';
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN;

const load = async () => ({
  ...(await import('../src/lib/kyivTime')),
  ...(await import('../src/lib/icsLink')),
  ...(await import('../src/api/ics.routes')),
  ...(await import('../src/bot/reminders')),
  ...(await import('../src/middleware/telegramAuth')),
});

function initData(token: string): string {
  const params = new URLSearchParams({ auth_date: '1790000000', user: JSON.stringify({ id: 42, username: 'student' }) });
  const text = [...params].map(([key, value]) => `${key}=${value}`).sort().join('\n');
  const secret = crypto.createHmac('sha256', 'WebAppData').update(token).digest();
  params.set('hash', crypto.createHmac('sha256', secret).update(text).digest('hex'));
  return params.toString();
}

test('Kyiv midnight follows daylight saving time', async () => {
  const { kyivMidnight } = await load();
  assert.equal(kyivMidnight('2026-07-01').toISOString(), '2026-06-30T21:00:00.000Z');
  assert.equal(kyivMidnight('2026-12-01').toISOString(), '2026-11-30T22:00:00.000Z');
  // The clocks change on 25 October, so this day has 25 hours
  const hours = (kyivMidnight('2026-10-26').getTime() - kyivMidnight('2026-10-25').getTime()) / 3_600_000;
  assert.equal(hours, 25);
});

test('a week starts on Monday', async () => {
  const { mondayOf } = await load();
  assert.equal(mondayOf('2026-09-06'), '2026-08-31');
  assert.equal(mondayOf('2026-09-07'), '2026-09-07');
});

test('initData is accepted only with the signature of this bot', async () => {
  const { parseAndVerifyInitData } = await load();
  assert.equal(parseAndVerifyInitData(initData(BOT_TOKEN), BOT_TOKEN)?.telegramId, 42);
  assert.equal(parseAndVerifyInitData(initData('other'), BOT_TOKEN), null);
  assert.equal(parseAndVerifyInitData('user=1', BOT_TOKEN), null);
});

test('calendar links expire and cannot be changed', async () => {
  const { createIcsPath, verifyIcsQuery } = await load();
  const now = Date.now();
  const path = createIcsPath({ kind: 'dates', value: '2026-09-01' }, now);
  const query = Object.fromEntries(new URL(path, 'http://localhost').searchParams);
  assert.deepEqual(verifyIcsQuery(query, now), { kind: 'dates', value: '2026-09-01' });
  assert.equal(verifyIcsQuery({ ...query, value: '2026-09-02' }, now), null);
  assert.equal(verifyIcsQuery(query, now + 11 * 60_000), null);
  assert.equal(verifyIcsQuery({}, now), null);
});

test('calendar lines are at most 75 bytes and keep their text', async () => {
  const { foldLine } = await load();
  const line = `SUMMARY:${'Програмування '.repeat(20)}`;
  const folded = foldLine(line);
  assert.ok(folded.split('\r\n').every((part) => Buffer.byteLength(part) <= 75));
  assert.equal(folded.replaceAll('\r\n ', ''), line);
});

test('quiet hours use Kyiv time and may cross midnight', async () => {
  const { isInQuietHours } = await load();
  const { DEFAULT_USER_SETTINGS } = await import('@shared/core');
  assert.equal(isInQuietHours(DEFAULT_USER_SETTINGS, new Date('2026-07-01T19:30:00Z')), true); // 22:30
  assert.equal(isInQuietHours(DEFAULT_USER_SETTINGS, new Date('2026-07-01T05:30:00Z')), false); // 08:30
});
