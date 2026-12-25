import { Router } from 'express';
import { isValidObjectId } from 'mongoose';
import { LessonModel } from '../db/models/Lesson';
import { createIcsPath, IcsTarget, verifyIcsQuery } from '../lib/icsLink';
import { addDays, isDate, kyivMidnight } from '../lib/kyivTime';
import { known } from '../lib/text';
import { validateInitData } from '../middleware/telegramAuth';

export const icsRouter = Router();

const MAX_DATES = 366;

function toIcsDate(date: Date): string {
  return `${date.toISOString().slice(0, 19).replace(/[-:]/g, '')}Z`;
}

/** RFC 5545: lines longer than 75 bytes continue on the next line after a space. */
export function foldLine(line: string): string {
  let result = '';
  let length = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (length + size > 75) {
      result += '\r\n ';
      length = 1;
    }
    result += char;
    length += size;
  }
  return result;
}

function escapeIcsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

interface LessonDoc {
  _id: unknown;
  title: string;
  type: string;
  start: Date;
  end: Date;
  teacher?: string | null;
  location?: string | null;
  teamsJoinUrl?: string | null;
  cancelled?: boolean;
}

const TYPE_LABEL: Record<string, string> = {
  lecture: 'Лекція', lab: 'Лабораторна', practice: 'Практична', consultation: 'Консультація',
};

function buildLessonEvent(lesson: LessonDoc, now: Date): string[] {
  const uid = `${String(lesson._id)}@teamsup`;
  const summary = `${lesson.title}${TYPE_LABEL[lesson.type] ? ` (${TYPE_LABEL[lesson.type]})` : ''}`;
  const descParts: string[] = [];
  if (known(lesson.teacher)) descParts.push(`Викладач: ${lesson.teacher}`);
  if (lesson.teamsJoinUrl) descParts.push(`Teams: ${lesson.teamsJoinUrl}`);
  const description = descParts.join('\n');

  const lines: string[] = [
    'BEGIN:VEVENT',
    foldLine(`UID:${uid}`),
    `DTSTAMP:${toIcsDate(now)}`,
    `DTSTART:${toIcsDate(new Date(lesson.start))}`,
    `DTEND:${toIcsDate(new Date(lesson.end))}`,
    foldLine(`SUMMARY:${escapeIcsText(summary)}`),
  ];
  const location = known(lesson.location);
  if (location) {
    lines.push(foldLine(`LOCATION:${escapeIcsText(location)}`));
  }
  if (description) {
    lines.push(foldLine(`DESCRIPTION:${escapeIcsText(description)}`));
  }
  if (lesson.teamsJoinUrl) {
    lines.push(foldLine(`URL:${lesson.teamsJoinUrl}`));
  }
  if (lesson.cancelled) {
    lines.push('STATUS:CANCELLED');
  }
  lines.push('END:VEVENT');
  return lines;
}

export function buildIcs(lessons: LessonDoc[]): string {
  const now = new Date();
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//TeamsUp//UA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...lessons.flatMap((l) => buildLessonEvent(l, now)),
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}

function parseTarget(body: { lessonId?: unknown; dates?: unknown } | undefined): IcsTarget | null {
  const { lessonId, dates } = body ?? {};
  if (typeof lessonId === 'string' && isValidObjectId(lessonId)) return { kind: 'lesson', value: lessonId };
  if (!Array.isArray(dates) || dates.length === 0 || dates.length > MAX_DATES) return null;
  if (!dates.every((date) => typeof date === 'string' && isDate(date))) return null;
  return { kind: 'dates', value: dates.join(',') };
}

// POST /api/ics/link — { lessonId } or { dates: ["2026-09-01"] }, returns a signed link
icsRouter.post('/link', validateInitData, (req, res) => {
  const target = parseTarget(req.body);
  if (!target) {
    res.status(400).json({ error: 'lessonId or dates are required' });
    return;
  }
  res.json({ path: createIcsPath(target) });
});

// GET /api/ics/schedule.ics — opened by the system browser
icsRouter.get('/schedule.ics', async (req, res) => {
  const target = verifyIcsQuery(req.query);
  if (!target) {
    res.status(403).send('The link is invalid or has expired');
    return;
  }
  try {
    const filter = target.kind === 'lesson'
      ? { _id: target.value }
      : {
          cancelled: { $ne: true },
          $or: target.value.split(',').map((date) => ({
            start: { $gte: kyivMidnight(date), $lt: kyivMidnight(addDays(date, 1)) },
          })),
        };
    const lessons = await LessonModel.find(filter).sort({ start: 1 }).lean();
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'inline; filename="schedule.ics"');
    res.setHeader('Cache-Control', 'private, no-store');
    res.send(buildIcs(lessons));
  } catch (err) {
    console.error('ics error', err);
    res.status(500).send('Error');
  }
});
