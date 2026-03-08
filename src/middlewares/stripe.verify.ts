import { Request, Response, NextFunction } from 'express';
import Stripe from 'stripe';
import { logger } from '../utils/logger';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2023-10-16' as any,
});

const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

export const verifyStripeSignature = (req: Request, res: Response, next: NextFunction) => {
  const sig = req.headers['stripe-signature'];

  if (!sig) {
    logger.warn('Stripe signature missing');
    res.status(401).json({ status: 'error', message: 'Stripe signature missing' });
    return;
  }

  try {
    // Construct the event using the raw body buffer
    const event = stripe.webhooks.constructEvent(req.body, sig, endpointSecret);
    // Attach the verified event to the request object for the controller to use
    (req as any).stripeEvent = event;
    next();
  } catch (err: any) {
    logger.error(`Webhook signature verification failed: ${err.message}`);
    res.status(401).json({ status: 'error', message: `Webhook signature verification failed: ${err.message}` });
  }
};
