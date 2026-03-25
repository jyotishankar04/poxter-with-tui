import { Router } from 'express';
import { getPrisma } from '@poxter/db';
import { getTweetMetrics } from '@poxter/twitter';

const router = Router();

router.get('/', async (_req, res) => {
  try {
    const db = getPrisma();

    const [totalTweets, recentTweets, topTopics] = await Promise.all([
      db.postedTweet.count(),
      db.postedTweet.findMany({
        orderBy: { postedAt: 'desc' },
        take: 20,
      }),
      db.postedTweet.groupBy({
        by: ['topic'],
        _sum: { likes: true, retweets: true, impressions: true },
        orderBy: { _sum: { impressions: 'desc' } },
        take: 10,
      }),
    ]);

    const totalLikes = recentTweets.reduce((sum, t) => sum + t.likes, 0);
    const totalRetweets = recentTweets.reduce((sum, t) => sum + t.retweets, 0);
    const totalImpressions = recentTweets.reduce((sum, t) => sum + t.impressions, 0);

    res.json({
      success: true,
      data: {
        totalTweets,
        totalLikes,
        totalRetweets,
        totalImpressions,
        topTopics: topTopics.map((t) => ({
          topic: t.topic,
          likes: t._sum.likes || 0,
          retweets: t._sum.retweets || 0,
          impressions: t._sum.impressions || 0,
        })),
        recentTweets,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

router.post('/refresh', async (_req, res) => {
  try {
    const db = getPrisma();
    const tweets = await db.postedTweet.findMany({
      where: {
        OR: [
          { metricsUpdatedAt: null },
          { metricsUpdatedAt: { lt: new Date(Date.now() - 60 * 60 * 1000) } },
        ],
      },
      take: 50,
    });

    let updated = 0;
    for (const tweet of tweets) {
      const metrics = await getTweetMetrics(tweet.tweetId);
      if (metrics) {
        await db.postedTweet.update({
          where: { id: tweet.id },
          data: {
            likes: metrics.likes,
            retweets: metrics.retweets,
            impressions: metrics.impressions,
            replies: metrics.replies,
            metricsUpdatedAt: new Date(),
          },
        });
        updated++;
      }
    }

    res.json({ success: true, data: { updated, total: tweets.length } });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
