import { Request, Response } from 'express';
import prisma from '../prisma/client';
import { logger } from '../utils/logger';

export const getEventStatus = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;
    const event = await prisma.webhookEvent.findUnique({
      where: { eventId: eventId as string },
    });

    if (!event) {
      res.status(404).json({ status: 'error', message: 'Event not found' });
      return;
    }

    res.status(200).json({
      eventId: event.eventId,
      status: event.status,
      retryCount: event.retryCount,
    });
  } catch (error) {
    logger.error({ error }, 'Error fetching event status');
    res.status(500).json({ status: 'error', message: 'Internal Server Error' });
  }
};

export const listEvents = async (req: Request, res: Response): Promise<void> => {
  try {
    const { status, eventType } = req.query;

    const filters: any = {};
    if (status && typeof status === 'string') filters.status = status;
    if (eventType && typeof eventType === 'string') filters.eventType = eventType;

    const events = await prisma.webhookEvent.findMany({
      where: filters,
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    res.status(200).json(events);
  } catch (error) {
    logger.error({ error }, 'Error listing events');
    res.status(500).json({ status: 'error', message: 'Internal Server Error' });
  }
};

export const replayEvent = async (req: Request, res: Response): Promise<void> => {
  try {
    const { eventId } = req.params;
    
    const event = await prisma.webhookEvent.findUnique({
      where: { eventId: eventId as string },
    });

    if (!event) {
      res.status(404).json({ status: 'error', message: 'Event not found' });
      return;
    }

    if (event.status === 'RECEIVED' || event.status === 'PROCESSING') {
      res.status(400).json({ status: 'error', message: 'Event is already pending or processing' });
      return;
    }

    // Reset status to RECEIVED so the worker picks it up again
    await prisma.webhookEvent.update({
      where: { eventId: eventId as string },
      data: {
        status: 'RECEIVED',
        retryCount: 0,
        errorMessage: null,
      },
    });

    logger.info({ eventId }, 'Event manually queued for replay');

    res.status(200).json({ status: 'success', message: 'Event queued for replay' });
  } catch (error) {
    logger.error({ error }, 'Error replaying event');
    res.status(500).json({ status: 'error', message: 'Internal Server Error' });
  }
};
