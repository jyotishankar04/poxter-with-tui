import axios from 'axios';
import { getEnv, getLogger, type WebSearchResult } from '@poxter/core';

const logger = getLogger();

export async function searchWeb(
  query: string,
  maxResults: number = 5,
): Promise<WebSearchResult[]> {
  const env = getEnv();

  if (env.SEARCH_PROVIDER === 'tavily' && env.TAVILY_API_KEY) {
    return searchWithTavily(query, maxResults, env.TAVILY_API_KEY);
  }

  if (env.SEARCH_PROVIDER === 'custom' && env.CUSTOM_SEARCH_URL) {
    return searchWithCustom(query, maxResults, env);
  }

  logger.warn('No search provider configured. Set TAVILY_API_KEY or CUSTOM_SEARCH_URL in .env');
  return [];
}

async function searchWithTavily(
  query: string,
  maxResults: number,
  apiKey: string,
): Promise<WebSearchResult[]> {
  try {
    const response = await axios.post(
      'https://api.tavily.com/search',
      {
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: maxResults,
        topic: 'general',
        days: 7,
        include_answer: true,
        include_raw_content: false,
      },
      { timeout: 15000 },
    );

    const results = response.data?.results || [];
    return results.map((r: any) => ({
      title: r.title || '',
      url: r.url || '',
      snippet: r.content || '',
      source: r.url ? new URL(r.url).hostname : 'unknown',
    }));
  } catch (error) {
    logger.error('Tavily search failed', { error: String(error), query });
    return [];
  }
}

async function searchWithCustom(
  query: string,
  maxResults: number,
  env: ReturnType<typeof getEnv>,
): Promise<WebSearchResult[]> {
  try {
    const headers: Record<string, string> = {};
    if (env.CUSTOM_SEARCH_API_KEY) {
      headers['Authorization'] = `Bearer ${env.CUSTOM_SEARCH_API_KEY}`;
    }

    const response = await axios.get(env.CUSTOM_SEARCH_URL!, {
      params: { q: query, count: maxResults },
      headers,
      timeout: 15000,
    });

    const results = response.data?.results || response.data?.items || [];
    return results.slice(0, maxResults).map((r: any) => ({
      title: r.title || r.name || '',
      url: r.url || r.link || '',
      snippet: r.snippet || r.description || '',
      source: r.source || (r.url ? new URL(r.url).hostname : 'unknown'),
    }));
  } catch (error) {
    logger.error('Custom search failed', { error: String(error), query });
    return [];
  }
}
