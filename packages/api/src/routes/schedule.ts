import { Router } from 'express';
import { getPrisma } from '@poxter/db';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const db = getPrisma();
    const items = await db.scheduleItem.findMany({
      orderBy: { scheduledAt: 'asc' },
      take: 50,
    });
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.get('/pending', async (_req, res) => {
  try {
    const db = getPrisma();
    const items = await db.scheduleItem.findMany({
      where: { status: 'pending' },
      orderBy: { scheduledAt: 'asc' },
    });
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/', async (req, res) => {
  try {
    const db = getPrisma();
    const { scheduledAt, topic, text, autoGenerate, researchFirst, tone } = req.body;

    if (!scheduledAt || !topic) {
      return res.status(400).json({ success: false, error: 'scheduledAt and topic are required' });
    }

    const item = await db.scheduleItem.create({
      data: {
        scheduledAt: new Date(scheduledAt),
        topic,
        text: text || null,
        autoGenerate: autoGenerate ?? true,
        researchFirst: researchFirst ?? true,
        tone: tone || 'professional',
      },
    });

    res.json({ success: true, data: item });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const db = getPrisma();
    await db.scheduleItem.delete({ where: { id: req.params.id } });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
