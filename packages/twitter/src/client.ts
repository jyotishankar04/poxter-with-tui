import { getTwitterClient } from './auth.js';
import { RateLimiter } from './rate-limiter.js';
import {
  getLogger,
  RATE_LIMITS,
  type TweetResult,
  type TwitterSearchResult,
  type TrendResult,
} from '@poxter/core';

const rateLimiter = new RateLimiter();
const logger = getLogger();

export async function postTweet(text: string): Promise<TweetResult> {
  const client = await getTwitterClient();

  if (!rateLimiter.check('tweets_post', RATE_LIMITS.TWEETS_POST.limit, RATE_LIMITS.TWEETS_POST.windowMs)) {
    return { success: false, text, error: 'Rate limit reached. Try again later.' };
  }

  try {
    const response = await client.post('/tweets', { text });
    const tweetId = response.data?.data?.id;

    logger.info('Tweet posted successfully', { tweetId, textLength: text.length });

    return { success: true, tweetId, text };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error('Failed to post tweet', { error: message, text });
    return { success: false, text, error: message };
  }
}

export async function postThread(tweets: string[]): Promise<TweetResult[]> {
  const results: TweetResult[] = [];
  let replyToId: string | undefined;

  for (const text of tweets) {
    const client = await getTwitterClient();

    if (!rateLimiter.check('tweets_post', RATE_LIMITS.TWEETS_POST.limit, RATE_LIMITS.TWEETS_POST.windowMs)) {
      results.push({ success: false, text, error: 'Rate limit reached' });
      continue;
    }

    try {
      const body: Record<string, unknown> = { text };
      if (replyToId) {
        body.reply = { in_reply_to_tweet_id: replyToId };
      }

      const response = await client.post('/tweets', body);
      const tweetId = response.data?.data?.id;
      replyToId = tweetId;

      results.push({ success: true, tweetId, text });
      logger.info('Thread tweet posted', { tweetId, position: results.length });

      // Small delay between thread posts
      await new Promise((r) => setTimeout(r, 1000));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      results.push({ success: false, text, error: message });
      logger.error('Failed to post thread tweet', { error: message });
      break;
    }
  }

  return results;
}

export async function searchRecentTweets(
  query: string,
  maxResults: number = 10,
): Promise<TwitterSearchResult[]> {
  const client = await getTwitterClient();

  if (!rateLimiter.check('search_recent', RATE_LIMITS.SEARCH_RECENT.limit, RATE_LIMITS.SEARCH_RECENT.windowMs)) {
    logger.warn('Search rate limit reached');
    return [];
  }

  try {
    const response = await client.get('/tweets/search/recent', {
      params: {
        query,
        max_results: Math.min(maxResults, 100),
        'tweet.fields': 'created_at,public_metrics,author_id',
      },
    });

    const tweets = response.data?.data || [];
    return tweets.map((t: any) => ({
      id: t.id,
      text: t.text,
      authorId: t.author_id,
      createdAt: t.created_at,
      likeCount: t.public_metrics?.like_count || 0,
      retweetCount: t.public_metrics?.retweet_count || 0,
    }));
  } catch (error) {
    logger.error('Failed to search tweets', { error: String(error), query });
    return [];
  }
}

export async function getTrends(woeid: number): Promise<TrendResult[]> {
  const client = await getTwitterClient();

  if (!rateLimiter.check('trends', RATE_LIMITS.TRENDS.limit, RATE_LIMITS.TRENDS.windowMs)) {
    logger.warn('Trends rate limit reached');
    return [];
  }

  try {
    // X API v2 trends endpoint
    const response = await client.get(`/trends/by/woeid/${woeid}`);
    const trends = response.data?.data || [];

    return trends.map((t: any) => ({
      name: t.name,
      tweetVolume: t.tweet_volume ?? null,
      url: t.url || `https://twitter.com/search?q=${encodeURIComponent(t.name)}`,
    }));
  } catch (error) {
    logger.error('Failed to get trends', { error: String(error), woeid });
    return [];
  }
}

export async function getTweetMetrics(tweetId: string): Promise<{
  likes: number;
  retweets: number;
  impressions: number;
  replies: number;
} | null> {
  const client = await getTwitterClient();

  try {
    const response = await client.get(`/tweets/${tweetId}`, {
      params: {
        'tweet.fields': 'public_metrics',
      },
    });

    const metrics = response.data?.data?.public_metrics;
    if (!metrics) return null;

    return {
      likes: metrics.like_count || 0,
      retweets: metrics.retweet_count || 0,
      impressions: metrics.impression_count || 0,
      replies: metrics.reply_count || 0,
    };
  } catch (error) {
    logger.error('Failed to get tweet metrics', { error: String(error), tweetId });
    return null;
  }
}

export async function validateCredentials(): Promise<boolean> {
  const client = await getTwitterClient();

  try {
    await client.get('/users/me');
    return true;
  } catch {
    return false;
  }
}
