import { ObjectId } from 'mongodb';

export type LessonType = 'lecture' | 'lab' | 'practice' | 'consultation';
export type ReminderMinutes = 5 | 10 | 15 | 30;
export type ThemePreference = 'auto' | 'light' | 'dark';

export interface Lesson {
  _id?: ObjectId;
  title: string;                 // "Математика"
  type: LessonType;
  start: Date;                   // ISO timestamp
  end: Date;                     // ISO timestamp
  teacher: string;               // "Іван Петренко"
  location: string;              // "онлайн" or "аудиторія 101"
  teamsJoinUrl?: string;         // "https://teams.microsoft.com/l/meetup-join/..."
  description?: string;
  cancelled?: boolean;
  source?: string;               // set for lessons added by hand, the sync does not delete them
  syncedAt: Date;
}

export interface UserReminder {
  lessonId: ObjectId | string;
  enabled: boolean;
}

export interface UserSettings {
  notificationsEnabled: boolean;
  reminderMinutes: ReminderMinutes;
  lessonStartNotify: boolean;    // notify at exact lesson start time
  quietHoursEnabled: boolean;
  quietHoursStart: string;       // "22:00" (HH:mm)
  quietHoursEnd: string;         // "08:00"
  autoRefresh: boolean;
  showSaturday: boolean;
  theme: ThemePreference;
  reminders: UserReminder[];
}

export interface User {
  _id?: ObjectId;
  telegramId: number;
  telegramUsername?: string;
  settings: UserSettings;
  createdAt?: Date;
  lastOpenedAt?: Date;
}
