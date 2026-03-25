// X API v2 Rate Limits (per 15-minute window)
export const RATE_LIMITS = {
  TWEETS_POST: { limit: 200, windowMs: 15 * 60 * 1000 },
  SEARCH_RECENT: { limit: 450, windowMs: 15 * 60 * 1000 },
  TRENDS: { limit: 75, windowMs: 15 * 60 * 1000 },
  USER_TWEETS: { limit: 900, windowMs: 15 * 60 * 1000 },
} as const;

// Retry configuration
export const RETRY_CONFIG = {
  MAX_RETRIES: 1,
  RETRY_DELAY_MS: 5000,
  BACKOFF_MULTIPLIER: 2,
} as const;

// WOEID locations for trends
export const WOEID_LOCATIONS: Record<string, number> = {
  worldwide: 1,
  us: 23424977,
  uk: 23424975,
  india: 23424848,
  canada: 23424775,
  australia: 23424748,
  germany: 23424829,
  japan: 23424856,
  brazil: 23424768,
  france: 23424819,
};

// Default settings
export const DEFAULTS = {
  MAX_TWEET_LENGTH: 280,
  THREAD_BREAK_THRESHOLD: 250,
  MAX_THREAD_LENGTH: 3,
  SEARCH_RESULTS_COUNT: 5,
  SCHEDULE_LOOKBACK_MINUTES: 1,
  CONVERSATION_TITLE_MAX_LENGTH: 50,
} as const;

// Supported AI models per provider
export const AI_MODELS = {
  openai: ['gpt-4.1', 'gpt-4.1-mini', 'gpt-4o', 'gpt-4o-mini', 'o3-mini'],
  anthropic: [
    'claude-sonnet-4-20250514',
    'claude-haiku-35-20241022',
    'claude-opus-4-20250514',
  ],
  ollama: ['llama3.1', 'llama3.2', 'mistral', 'qwen2.5', 'phi4'],
} as const;
