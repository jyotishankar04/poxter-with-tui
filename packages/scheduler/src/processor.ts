import { getLogger, getEnv, RETRY_CONFIG, type TweetResult } from '@poxter/core';
import { getPrisma } from '@poxter/db';
import { generateTweet } from '@poxter/ai';
import { postTweet, postThread } from '@poxter/twitter';
import { searchWeb } from '@poxter/research';
import { fetchRecentTweets, fetchTrends, formatTwitterResearch } from '@poxter/research';

const logger = getLogger();

export async function processScheduleItem(itemId: string): Promise<TweetResult> {
  const db = getPrisma();
  const env = getEnv();

  const item = await db.scheduleItem.findUnique({ where: { id: itemId } });
  if (!item) {
    return { success: false, text: '', error: 'Schedule item not found' };
  }

  if (item.status === 'posted') {
    return { success: false, text: item.text || '', error: 'Already posted' };
  }

  // Mark as processing
  await db.scheduleItem.update({
    where: { id: itemId },
    data: { status: 'processing', updatedAt: new Date() },
  });

  try {
    let tweetText = item.text;

    // Auto-generate if no text provided
    if (!tweetText && item.autoGenerate) {
      let research: string | undefined;

      if (item.researchFirst) {
        logger.info('Running research before generation', { topic: item.topic });
        const [webResults, tweetResults, trends] = await Promise.all([
          searchWeb(item.topic, 5),
          fetchRecentTweets(item.topic, 10),
          fetchTrends(env.X_TRENDS_WOEID),
        ]);

        const parts: string[] = [];
        if (webResults.length > 0) {
          parts.push('Web results:\n' + webResults.map((r: { title: string; snippet: string }) => `- ${r.title}: ${r.snippet}`).join('\n'));
        }
        if (tweetResults.length > 0) {
          parts.push('\nRecent tweets:\n' + formatTwitterResearch(tweetResults, trends));
        }
        research = parts.join('\n\n');
      }

      const result = await generateTweet(item.topic, item.tone, research);
      tweetText = result.tweet;
    }

    if (!tweetText) {
      throw new Error('No tweet text available');
    }

    // Check dry run
    if (env.DRY_RUN) {
      logger.info('DRY RUN: Would post tweet', { text: tweetText, topic: item.topic });
      await db.scheduleItem.update({
        where: { id: itemId },
        data: {
          status: 'pending',
          text: tweetText,
          error: 'Dry run - not posted',
          updatedAt: new Date(),
        },
      });
      return { success: true, text: tweetText };
    }

    // Post the tweet
    const result = await postTweet(tweetText);

    if (result.success && result.tweetId) {
      await db.postedTweet.create({
        data: {
          tweetId: result.tweetId,
          text: tweetText,
          topic: item.topic,
          tone: item.tone,
        },
      });

      await db.scheduleItem.update({
        where: { id: itemId },
        data: {
          status: 'posted',
          postedTweetId: result.tweetId,
          text: tweetText,
          error: null,
          updatedAt: new Date(),
        },
      });

      logger.info('Scheduled tweet posted', { tweetId: result.tweetId, topic: item.topic });
      return result;
    }

    // Failed - check retry
    if (item.retryCount < RETRY_CONFIG.MAX_RETRIES) {
      await db.scheduleItem.update({
        where: { id: itemId },
        data: {
          status: 'pending',
          retryCount: item.retryCount + 1,
          error: result.error || 'Unknown error - will retry',
          updatedAt: new Date(),
        },
      });
      logger.warn('Tweet failed, will retry', { error: result.error, retries: item.retryCount + 1 });
      return result;
    }

    // Max retries reached
    await db.scheduleItem.update({
      where: { id: itemId },
      data: {
        status: 'failed',
        error: result.error || 'Max retries exceeded',
        updatedAt: new Date(),
      },
    });

    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Failed to process schedule item', { error: message, itemId });

    await db.scheduleItem.update({
      where: { id: itemId },
      data: {
        status: 'failed',
        error: message,
        updatedAt: new Date(),
      },
    });

    return { success: false, text: '', error: message };
  }
}

export async function processAllPending(): Promise<{ processed: number; success: number; failed: number }> {
  const db = getPrisma();
  const now = new Date();

  const pendingItems = await db.scheduleItem.findMany({
    where: {
      status: 'pending',
      scheduledAt: { lte: now },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  let success = 0;
  let failed = 0;

  for (const item of pendingItems) {
    const result = await processScheduleItem(item.id);
    if (result.success) success++;
    else failed++;

    // Small delay between posts
    await new Promise((r) => setTimeout(r, 2000));
  }

  logger.info('Processed pending items', { processed: pendingItems.length, success, failed });
  return { processed: pendingItems.length, success, failed };
}
