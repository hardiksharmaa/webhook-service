import { PrismaClient, WebhookEvent } from '@prisma/client';
import { logger } from '../utils/logger';
import prisma from '../prisma/client';

const MAX_RETRIES = 5;

// Mock processing logic that randomly fails 30% of the time to demonstrate retries
const processEvent = async (event: WebhookEvent): Promise<void> => {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      const isSuccess = Math.random() > 0.3;
      if (isSuccess) {
        resolve();
      } else {
        reject(new Error('Mock random processing failure'));
      }
    }, 500); // simulate 500ms process time
  });
};

export const processPendingEvents = async () => {
  try {
    // 1. Fetch RECEIVED events
    const receivedEvents = await prisma.webhookEvent.findMany({
      where: { status: 'RECEIVED' },
      take: 10,
    });

    // 2. Fetch eligible FAILED events using raw SQL for dynamic interval checks
    // Retry schedule: 1, 5, 15, 30, 60 mins
    const failedEvents: WebhookEvent[] = await prisma.$queryRaw`
      SELECT * FROM "WebhookEvent"
      WHERE status = 'FAILED'
        AND "retryCount" < ${MAX_RETRIES}
        AND (
          ("retryCount" = 0 AND "updatedAt" <= NOW() - INTERVAL '1 minute') OR
          ("retryCount" = 1 AND "updatedAt" <= NOW() - INTERVAL '5 minutes') OR
          ("retryCount" = 2 AND "updatedAt" <= NOW() - INTERVAL '15 minutes') OR
          ("retryCount" = 3 AND "updatedAt" <= NOW() - INTERVAL '30 minutes') OR
          ("retryCount" = 4 AND "updatedAt" <= NOW() - INTERVAL '60 minutes')
        )
      LIMIT 10
    `;

    const eventsToProcess = [...receivedEvents, ...failedEvents];

    for (const event of eventsToProcess) {
      // Mark as processing
      await prisma.webhookEvent.update({
        where: { id: event.id },
        data: { status: 'PROCESSING' },
      });

      logger.info({ eventId: event.eventId, retryCount: event.retryCount }, 'Processing event');

      try {
        await processEvent(event);

        // Mark as PROCESSED
        await prisma.webhookEvent.update({
          where: { id: event.id },
          data: {
            status: 'PROCESSED',
            errorMessage: null, // clear any previous errors
          },
        });

        logger.info({ eventId: event.eventId }, 'Event successfully processed');
      } catch (err: any) {
        // Mark as FAILED and increment retry count
        const newRetryCount = event.retryCount + 1;
        const newStatus = newRetryCount >= MAX_RETRIES ? 'FAILED_PERMANENTLY' : 'FAILED';

        await prisma.webhookEvent.update({
          where: { id: event.id },
          data: {
            status: newStatus,
            retryCount: newRetryCount,
            errorMessage: err.message,
          },
        });

        logger.error(
          { eventId: event.eventId, retryCount: newRetryCount, newStatus },
          `Event processing failed: ${err.message}`
        );
      }
    }
  } catch (err) {
    logger.error({ err }, 'Error in processPendingEvents worker');
  }
};

let workerInterval: NodeJS.Timeout | null = null;

export const startWorker = () => {
  if (workerInterval) return;
  logger.info('Starting background event processor worker...');
  // Poll every 10 seconds
  workerInterval = setInterval(processPendingEvents, 10 * 1000);
};

export const stopWorker = () => {
  if (workerInterval) {
    logger.info('Stopping background event processor worker...');
    clearInterval(workerInterval);
    workerInterval = null;
  }
};
