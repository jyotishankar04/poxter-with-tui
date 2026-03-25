import { tool } from '@langchain/core/tools';
import { z } from 'zod';
import { searchWeb } from '@poxter/research';

export const webSearchTool = tool(
  async ({ query, maxResults }) => {
    const results = await searchWeb(query, maxResults ?? 5);
    if (results.length === 0) return 'No web results found.';

    return results
      .map(
        (r, i) =>
          `${i + 1}. ${r.title}\n   ${r.url}\n   ${r.snippet}`,
      )
      .join('\n\n');
  },
  {
    name: 'web_search',
    description: 'Search the web for latest news and information about a topic. Returns top results with titles, URLs, and snippets.',
    schema: z.object({
      query: z.string().describe('The search query'),
      maxResults: z.number().optional().default(5).describe('Maximum results to return'),
    }),
  },
);
