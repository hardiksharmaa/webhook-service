import { Router, raw } from 'express';
import { receiveWebhook } from '../controllers/webhook.controller';
import { verifyStripeSignature } from '../middlewares/stripe.verify';

const router = Router();

// Stripe requires the raw body to construct the event
router.post(
  '/stripe',
  raw({ type: 'application/json' }),
  verifyStripeSignature,
  receiveWebhook
);

export default router;
