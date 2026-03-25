import cron from 'node-cron';
import { getLogger, getEnv } from '@poxter/core';
import { processAllPending } from './processor.js';

let cronJob: cron.ScheduledTask | null = null;
const logger = getLogger();

export function startScheduler(): cron.ScheduledTask {
  if (cronJob) {
    logger.warn('Scheduler already running');
    return cronJob;
  }

  const env = getEnv();
  const interval = env.SCHEDULE_CHECK_INTERVAL;

  if (!cron.validate(interval)) {
    throw new Error(`Invalid cron expression: ${interval}`);
  }

  logger.info('Starting scheduler', { interval });

  cronJob = cron.schedule(interval, async () => {
    try {
      await processAllPending();
    } catch (error) {
      logger.error('Scheduler tick failed', { error: String(error) });
    }
  });

  return cronJob;
}

export function stopScheduler(): void {
  if (cronJob) {
    cronJob.stop();
    cronJob = null;
    logger.info('Scheduler stopped');
  }
}

export function isSchedulerRunning(): boolean {
  return cronJob !== null;
}
