import { Schema, model, Document } from 'mongoose';
import { User as IUser, UserSettings, DEFAULT_USER_SETTINGS } from '@shared/core';

export interface UserDocument extends Omit<IUser, '_id'>, Document {}

const UserSettingsSchema = new Schema<UserSettings>(
  {
    notificationsEnabled: { type: Boolean, default: DEFAULT_USER_SETTINGS.notificationsEnabled },
    reminderMinutes: { type: Number, enum: [5, 10, 15, 30], default: DEFAULT_USER_SETTINGS.reminderMinutes },
    lessonStartNotify: { type: Boolean, default: DEFAULT_USER_SETTINGS.lessonStartNotify },
    quietHoursEnabled: { type: Boolean, default: DEFAULT_USER_SETTINGS.quietHoursEnabled },
    quietHoursStart: { type: String, default: DEFAULT_USER_SETTINGS.quietHoursStart },
    quietHoursEnd: { type: String, default: DEFAULT_USER_SETTINGS.quietHoursEnd },
    autoRefresh: { type: Boolean, default: DEFAULT_USER_SETTINGS.autoRefresh },
    showSaturday: { type: Boolean, default: DEFAULT_USER_SETTINGS.showSaturday },
    theme: { type: String, enum: ['auto', 'light', 'dark'], default: DEFAULT_USER_SETTINGS.theme },
    reminders: [
      {
        lessonId: { type: Schema.Types.ObjectId, ref: 'Lesson' },
        enabled: { type: Boolean, default: true },
      },
    ],
  },
  { _id: false }
);

const UserSchema = new Schema<UserDocument>(
  {
    telegramId: { type: Number, required: true, unique: true, index: true },
    telegramUsername: { type: String, default: null },
    settings: { type: UserSettingsSchema, default: () => ({ ...DEFAULT_USER_SETTINGS }) },
    createdAt: { type: Date, default: () => new Date() },
    lastOpenedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

export const UserModel = model<UserDocument>('User', UserSchema);
