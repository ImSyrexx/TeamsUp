import { Schema, model, Document } from 'mongoose';
import { Lesson as ILesson } from '@shared/core';

interface LessonDocument extends Omit<ILesson, '_id'>, Document {}

const LessonSchema = new Schema<LessonDocument>(
  {
    title: { type: String, required: true },
    type: { type: String, enum: ['lecture', 'lab', 'practice', 'consultation'], required: true },
    start: { type: Date, required: true, index: true },
    end: { type: Date, required: true },
    teacher: { type: String, required: true },
    location: { type: String, required: true },
    teamsJoinUrl: { type: String, default: null },
    description: { type: String, default: null },
    cancelled: { type: Boolean, default: false },
    source: { type: String, default: null }, // set for lessons added by hand, the sync does not delete them
    syncedAt: { type: Date, default: () => new Date() },
  },
  { timestamps: true }
);

// Index for efficient queries by date range
LessonSchema.index({ start: 1, end: 1 });

export const LessonModel = model<LessonDocument>('Lesson', LessonSchema);
