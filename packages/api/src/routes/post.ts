import { Router } from 'express';
import { getPrisma } from '@poxter/db';
import { generateTweet } from '@poxter/ai';
import { postTweet, postThread } from '@poxter/twitter';
import { getEnv } from '@poxter/core';

const router = Router();

router.post('/generate', async (req, res) => {
  try {
    const { topic, tone, research } = req.body;
    if (!topic) {
      return res.status(400).json({ success: false, error: 'topic is required' });
    }

    const result = await generateTweet(topic, tone, research);
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/', async (req, res) => {
  try {
    const env = getEnv();
    const { text, topic, tone, dryRun } = req.body;

    let tweetText = text;

    if (!tweetText && topic) {
      const result = await generateTweet(topic, tone);
      tweetText = result.tweet;
    }

    if (!tweetText) {
      return res.status(400).json({ success: false, error: 'text or topic is required' });
    }

    if (dryRun || env.DRY_RUN) {
      return res.json({
        success: true,
        data: { text: tweetText, dryRun: true },
      });
    }

    const result = await postTweet(tweetText);

    if (result.success && result.tweetId) {
      const db = getPrisma();
      await db.postedTweet.create({
        data: {
          tweetId: result.tweetId,
          text: tweetText,
          topic: topic || 'manual',
          tone: tone || env.DEFAULT_TONE,
        },
      });
    }

    res.json({ success: result.success, data: result });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
