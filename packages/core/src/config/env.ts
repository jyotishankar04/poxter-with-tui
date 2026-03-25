import { z } from 'zod';
import { config } from 'dotenv';
import { readFileSync, existsSync } from 'fs';
import { resolve } from 'path';

export const envSchema = z.object({
  DATABASE_URL: z.string().default('file:./data/poxter.db'),
  AI_PROVIDER: z.enum(['openai', 'anthropic', 'ollama']).default('openai'),
  OPENAI_API_KEY: z.string().optional(),
  ANTHROPIC_API_KEY: z.string().optional(),
  OLLAMA_BASE_URL: z.string().default('http://localhost:11434'),
  OLLAMA_MODEL: z.string().default('llama3.1'),
  X_BEARER_TOKEN: z.string().optional(),
  X_API_KEY: z.string().optional(),
  X_API_SECRET: z.string().optional(),
  X_ACCESS_TOKEN: z.string().optional(),
  X_ACCESS_SECRET: z.string().optional(),
  SEARCH_PROVIDER: z.enum(['tavily', 'custom']).default('tavily'),
  TAVILY_API_KEY: z.string().optional(),
  CUSTOM_SEARCH_URL: z.string().optional(),
  CUSTOM_SEARCH_API_KEY: z.string().optional(),
  INTERESTS: z.string().default('backend,ai,startups'),
  DEFAULT_TONE: z.enum(['casual', 'professional', 'newsy', 'technical']).default('professional'),
  MAX_TWEET_LENGTH: z.coerce.number().default(280),
  ENABLE_THREADS: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .default('true'),
  DRY_RUN: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .default('false'),
  SCHEDULE_CHECK_INTERVAL: z.string().default('* * * * *'),
  X_TRENDS_WOEID: z.coerce.number().default(23424848),
  X_SEARCH_MAX_RESULTS: z.coerce.number().default(10),
  PORT: z.coerce.number().default(3000),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // OAuth 2.0 (PKCE) for user-level posting
  OAUTH_CLIENT_ID: z.string().optional(),
  OAUTH_CLIENT_SECRET: z.string().optional(),
  OAUTH_CALLBACK_URL: z.string().default('http://localhost:3000/auth/callback'),
  OAUTH_SCOPES: z
    .string()
    .optional()
    .default('tweet.read tweet.write users.read offline.access'),
});

export type Env = z.infer<typeof envSchema>;

let cachedEnv: Env | null = null;

export function loadEnv(): Env {
  if (cachedEnv) return cachedEnv;

  // Try to load .env from CWD and parent dirs
  const cwd = process.cwd();
  const candidates = [
    resolve(cwd, '.env'),
    resolve(cwd, '..', '.env'),
    resolve(cwd, '..', '..', '.env'),
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate)) {
      config({ path: candidate });
      break;
    }
  }

  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment variables:');
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }

  cachedEnv = result.data;
  return cachedEnv;
}

export function getEnv(): Env {
  if (!cachedEnv) return loadEnv();
  return cachedEnv;
}
