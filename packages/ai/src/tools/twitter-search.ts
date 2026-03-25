import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { fetchRecentTweets, formatTwitterResearch } from '@poxter/research';

export const twitterSearchTool = tool(
  async ({ query, maxResults }) => {
    const tweets = await fetchRecentTweets(query, maxResults ?? 10);
    if (tweets.length === 0) return 'No recent tweets found.';

    return tweets
      .map(
        (t, i) =>
          `${i + 1}. "${t.text.slice(0, 150)}..." (${t.likeCount} likes, ${t.retweetCount} RTs)`,
      )
      .join('\n');
  },
  {
    name: 'twitter_search',
    description: 'Search recent tweets on X/Twitter for a given topic. Returns recent tweets with engagement metrics.',
    schema: z.object({
      query: z.string().describe('Search query for tweets'),
      maxResults: z.number().optional().default(10).describe('Max tweets to return'),
    }),
  },
);
