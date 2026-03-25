import { searchRecentTweets, getTrends } from '@poxter/twitter';
import { getLogger, type TwitterSearchResult, type TrendResult } from '@poxter/core';

const logger = getLogger();

export async function fetchRecentTweets(
  topic: string,
  maxResults: number = 10,
): Promise<TwitterSearchResult[]> {
  try {
    const query = `${topic} -is:retweet lang:en`;
    const tweets = await searchRecentTweets(query, maxResults);
    logger.info('Fetched recent tweets', { topic, count: tweets.length });
    return tweets;
  } catch (error) {
    logger.error('Failed to fetch tweets', { error: String(error), topic });
    return [];
  }
}

export async function fetchTrends(woeid: number): Promise<TrendResult[]> {
  try {
    const trends = await getTrends(woeid);
    logger.info('Fetched trends', { woeid, count: trends.length });
    return trends;
  } catch (error) {
    logger.error('Failed to fetch trends', { error: String(error), woeid });
    return [];
  }
}

export function formatTwitterResearch(
  tweets: TwitterSearchResult[],
  trends: TrendResult[],
): string {
  const parts: string[] = [];

  if (trends.length > 0) {
    parts.push('Current Trends:');
    trends.slice(0, 10).forEach((t, i) => {
      const vol = t.tweetVolume ? ` (${t.tweetVolume.toLocaleString()} tweets)` : '';
      parts.push(`  ${i + 1}. ${t.name}${vol}`);
    });
    parts.push('');
  }

  if (tweets.length > 0) {
    parts.push('Recent Tweets:');
    tweets.slice(0, 5).forEach((t) => {
      parts.push(`  - "${t.text.slice(0, 120)}..." (${t.likeCount} likes, ${t.retweetCount} RTs)`);
    });
  }

  return parts.join('\n');
}
