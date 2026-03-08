import { logger } from '../utils/logger';
import prisma from '../prisma/client';

export const storeWebhookEvent = async (event: any): Promise<boolean> => {
  try {
    const existingEvent = await prisma.webhookEvent.findUnique({
      where: { eventId: event.id },
    });

    if (existingEvent) {
      logger.info({ eventId: event.id }, 'Duplicate webhook event detected, skipping insertion.');
      return false; // Indicates it was a duplicate
    }

    await prisma.webhookEvent.create({
      data: {
        eventId: event.id,
        eventType: event.type,
        payload: event,
        status: 'RECEIVED',
      },
    });

    logger.info({ eventId: event.id }, 'Successfully stored new webhook event.');
    return true; // Indicates successfully inserted
  } catch (error: any) {
    logger.error({ eventId: event.id, error: error.message }, 'Failed to store webhook event');
    throw error;
  }
};
