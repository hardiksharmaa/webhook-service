import { Request, Response } from 'express';
import { logger } from '../utils/logger';
import { storeWebhookEvent } from '../services/event.service';

export const receiveWebhook = async (req: Request, res: Response): Promise<void> => {
  const event = (req as any).stripeEvent;

  logger.info({ eventId: event.id, eventType: event.type }, 'Received Stripe Webhook');

  try {
    const inserted = await storeWebhookEvent(event);
    
    if (!inserted) {
      logger.info({ eventId: event.id }, 'Event already exists (idempotency triggered). Responding with 200 OK.');
    } else {
      logger.info({ eventId: event.id }, 'Event processed and stored.');
    }

    res.status(200).json({ received: true });
  } catch (error) {
    logger.error({ error }, 'Error storing webhook event');
    // Still return 200 to Stripe to avoid it retrying purely internal DB failures unless we want it to retry later?
    // Stripe retries on 500. Depending on product requirements we might return 500 if DB is down. 
    // The PRD says "Stripe retries events on failure" so returning 500 on DB failure makes sense so Stripe retries.
    res.status(500).json({ status: 'error', message: 'Internal Server Error storing event' });
  }
};
