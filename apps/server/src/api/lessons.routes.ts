import { Router } from 'express';
import { LessonModel } from '../db/models/Lesson';
import { validateInitData } from '../middleware/telegramAuth';

export const lessonsRouter = Router();

lessonsRouter.use(validateInitData);

// GET /api/lessons
lessonsRouter.get('/', async (_req, res) => {
  try {
    res.json(await LessonModel.find().sort({ start: 1 }).lean());
  } catch (err) {
    console.error('get lessons error', err);
    res.status(500).json({ error: 'Failed to fetch lessons' });
  }
});
