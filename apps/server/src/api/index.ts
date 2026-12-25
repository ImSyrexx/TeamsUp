import { Router } from 'express';
import { lessonsRouter } from './lessons.routes';
import { meRouter } from './me.routes';
import { icsRouter } from './ics.routes';

export const apiRouter = Router();

apiRouter.use('/ics', icsRouter);

apiRouter.use('/lessons', lessonsRouter);
apiRouter.use('/me', meRouter);
