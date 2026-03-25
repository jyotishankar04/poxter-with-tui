import { Router } from 'express';
import { getPrisma } from '@poxter/db';
import { validateCredentials } from '@poxter/twitter';
import { isSchedulerRunning } from '@poxter/scheduler';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const db = getPrisma();

    // Check DB connection
    let dbHealthy = false;
    try {
      await db.$queryRaw`SELECT 1`;
      dbHealthy = true;
    } catch {}

    // Check Twitter credentials (non-blocking)
    let twitterHealthy = false;
    try {
      twitterHealthy = await validateCredentials();
    } catch {}

    const healthy = dbHealthy;

    res.status(healthy ? 200 : 503).json({
      success: healthy,
      data: {
        status: healthy ? 'healthy' : 'degraded',
        database: dbHealthy ? 'connected' : 'disconnected',
        twitter: twitterHealthy ? 'authenticated' : 'not authenticated',
        scheduler: isSchedulerRunning() ? 'running' : 'stopped',
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
