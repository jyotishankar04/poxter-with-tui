import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { fetchTrends } from '@poxter/research';
import { getEnv } from '@poxter/core';

export const trendsTool = tool(
  async ({ woeid }) => {
    const env = getEnv();
    const id = woeid ?? env.X_TRENDS_WOEID;
    const trends = await fetchTrends(id);

    if (trends.length === 0) return 'No trends available.';

    return trends
      .slice(0, 15)
      .map((t, i) => {
        const vol = t.tweetVolume ? ` (${t.tweetVolume.toLocaleString()} tweets)` : '';
        return `${i + 1}. ${t.name}${vol}`;
      })
      .join('\n');
  },
  {
    name: 'get_trends',
    description: 'Get current trending topics on X/Twitter for a location. Uses WOEID (Where On Earth ID).',
    schema: z.object({
      woeid: z.number().optional().describe('WOEID for location. Default: India (23424848). US: 23424977, Worldwide: 1'),
    }),
  },
);
