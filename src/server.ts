import express, { Request, Response } from 'express';
import { logger } from './utils/logger';
import webhookRoutes from './routes/webhook.routes';
import eventRoutes from './routes/event.routes';
import { startWorker, stopWorker } from './workers/event.processor';
import { errorHandler } from './middlewares/error.middleware';

const app = express();
const port = process.env.PORT || 3000;

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
});

// Mount webhook routes
app.use('/api/v1/webhooks', webhookRoutes);

// General JSON parser for any future non-webhook routes
app.use(express.json());

// Mount management routes
app.use('/api/v1/events', eventRoutes);

// Centralized Error Handling
app.use(errorHandler);

// Start server
const server = app.listen(port, () => {
  logger.info(`Server listening on port ${port}`);
  startWorker();
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  stopWorker();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  stopWorker();
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

export default app;
