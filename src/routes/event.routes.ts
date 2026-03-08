import { Router } from 'express';
import { getEventStatus, listEvents, replayEvent } from '../controllers/event.controller';

const router = Router();

router.get('/', listEvents);
router.get('/:eventId', getEventStatus);
router.post('/:eventId/replay', replayEvent);

export default router;
