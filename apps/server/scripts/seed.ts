import { connectDB, disconnectDB } from '../src/db/connect';
import { LessonModel } from '../src/db/models/Lesson';
import type { LessonType } from '@shared/core';

type SeedLesson = {
  title: string;
  type: LessonType;
  startHour: number;
  startMinute: number;
  durationMin: number;
  teacher: string;
  location: string;
  teamsJoinUrl?: string;
};

const WEEKLY_TEMPLATE: Record<number, SeedLesson[]> = {
  1: [
    { title: 'Вища математика', type: 'lecture', startHour: 8, startMinute: 30, durationMin: 80,
      teacher: 'Ковальчук О. І.', location: 'ауд. 215' },
    { title: 'Основи алгоритмізації', type: 'lecture', startHour: 10, startMinute: 10, durationMin: 80,
      teacher: 'доц. Гриценко А. В.', location: 'ауд. 118' },
    { title: 'Англійська мова', type: 'practice', startHour: 11, startMinute: 50, durationMin: 80,
      teacher: 'викл. Шевченко М. П.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_eng' },
  ],
  2: [
    { title: 'Фізика', type: 'lecture', startHour: 8, startMinute: 30, durationMin: 80,
      teacher: 'проф. Іваненко В. О.', location: 'ауд. 301' },
    { title: 'Веб-технології', type: 'lab', startHour: 10, startMinute: 10, durationMin: 80,
      teacher: 'ст. викл. Романюк П. І.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_web' },
    { title: 'Філософія', type: 'practice', startHour: 11, startMinute: 50, durationMin: 80,
      teacher: 'доц. Петренко Л. М.', location: 'ауд. 112' },
  ],
  3: [
    { title: "Об'єктно-орієнтоване програмування", type: 'lab', startHour: 8, startMinute: 30, durationMin: 80,
      teacher: 'ст. викл. Бондаренко І. В.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_oop' },
    { title: 'Бази даних', type: 'lecture', startHour: 10, startMinute: 10, durationMin: 80,
      teacher: 'доц. Мельник Т. С.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_db' },
    { title: 'Дискретна математика', type: 'practice', startHour: 11, startMinute: 50, durationMin: 80,
      teacher: 'доц. Ткаченко Н. І.', location: 'ауд. 205' },
  ],
  4: [
    { title: 'Комп\'ютерні мережі', type: 'lecture', startHour: 8, startMinute: 30, durationMin: 80,
      teacher: 'проф. Литвин О. Д.', location: 'ауд. 401' },
    { title: 'Веб-технології', type: 'practice', startHour: 10, startMinute: 10, durationMin: 80,
      teacher: 'ст. викл. Романюк П. І.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_web2' },
  ],
  5: [
    { title: 'Вища математика', type: 'practice', startHour: 8, startMinute: 30, durationMin: 80,
      teacher: 'Ковальчук О. І.', location: 'ауд. 215' },
    { title: "Об'єктно-орієнтоване програмування", type: 'lab', startHour: 10, startMinute: 10, durationMin: 80,
      teacher: 'ст. викл. Бондаренко І. В.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_oop2' },
    { title: 'Англійська мова', type: 'practice', startHour: 11, startMinute: 50, durationMin: 80,
      teacher: 'викл. Шевченко М. П.', location: 'онлайн',
      teamsJoinUrl: 'https://teams.microsoft.com/l/meetup-join/19%3ameeting_eng2' },
    { title: 'Бази даних', type: 'lecture', startHour: 13, startMinute: 30, durationMin: 80,
      teacher: 'доц. Мельник Т. С.', location: 'ауд. 203' },
  ],
};

function getMondayOfWeek(anchor: Date): Date {
  const day = anchor.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  const d = new Date(anchor);
  d.setDate(anchor.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

async function seed() {
  await connectDB();

  console.log('Deleting existing lessons...');
  const deleted = await LessonModel.deleteMany({});
  console.log(`  Removed ${deleted.deletedCount} lessons`);

  const monday = getMondayOfWeek(new Date());
  const weeksToSeed = 3;
  const toInsert: Array<Record<string, unknown>> = [];

  for (let w = -1; w < weeksToSeed - 1; w++) {
    for (const [dowStr, lessons] of Object.entries(WEEKLY_TEMPLATE)) {
      const dow = Number(dowStr);
      const date = new Date(monday);
      date.setDate(monday.getDate() + (w * 7) + (dow - 1));
      for (const l of lessons) {
        const start = new Date(date);
        start.setHours(l.startHour, l.startMinute, 0, 0);
        const end = new Date(start.getTime() + l.durationMin * 60_000);
        toInsert.push({
          title: l.title, type: l.type, start, end,
          teacher: l.teacher, location: l.location,
          teamsJoinUrl: l.teamsJoinUrl ?? null,
        });
      }
    }
  }

  console.log(`Inserting ${toInsert.length} lessons across ${weeksToSeed} weeks (starting last week)...`);
  await LessonModel.insertMany(toInsert);
  console.log('✓ Seed complete');

  await disconnectDB();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
