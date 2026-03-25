import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { getEnv, getLogger, getTweetPrompt, getThreadPrompt, DEFAULTS } from '@poxter/core';
import { createLLM } from './llm-factory.js';

const logger = getLogger();

export interface TweetGenerationResult {
  tweet: string;
  isThread: boolean;
  threadTweets: string[];
}

export async function generateTweet(
  topic: string,
  tone?: string,
  research?: string,
): Promise<TweetGenerationResult> {
  const env = getEnv();
  const effectiveTone = (tone || env.DEFAULT_TONE) as any;

  logger.info('Generating tweet', { topic, tone: effectiveTone });

  const llm = await createLLM();
  const prompt = getTweetPrompt(topic, effectiveTone, research);

  const response = await llm.invoke([
    new SystemMessage(prompt),
    new HumanMessage(`Write a tweet about: ${topic}`),
  ]);

  let tweet =
    typeof response.content === 'string'
      ? response.content.trim()
      : JSON.stringify(response.content).trim();

  // Clean up quotes if AI wraps tweet in quotes
  tweet = tweet.replace(/^["']|["']$/g, '');

  // Check if we should make it a thread
  if (env.ENABLE_THREADS && tweet.length > DEFAULTS.MAX_TWEET_LENGTH) {
    logger.info('Tweet too long, generating thread', { length: tweet.length });
    return generateThread(topic, effectiveTone, research);
  }

  // Truncate if still too long
  if (tweet.length > env.MAX_TWEET_LENGTH) {
    tweet = tweet.slice(0, env.MAX_TWEET_LENGTH - 3) + '...';
  }

  return { tweet, isThread: false, threadTweets: [] };
}

export async function generateThread(
  topic: string,
  tone?: string,
  research?: string,
): Promise<TweetGenerationResult> {
  const env = getEnv();
  const effectiveTone = (tone || env.DEFAULT_TONE) as any;

  logger.info('Generating thread', { topic, tone: effectiveTone });

  const llm = await createLLM();
  const prompt = getThreadPrompt(topic, effectiveTone, research);

  const response = await llm.invoke([
    new SystemMessage(prompt),
    new HumanMessage(`Create a thread about: ${topic}`),
  ]);

  const content =
    typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

  // Parse thread tweets (split by numbered markers or double newlines)
  const tweets = content
    .split(/\n(?:\d+[\/.]\s*|\-\s*)/)
    .map((t: string) => t.trim())
    .filter((t: string) => t.length > 0 && t.length <= DEFAULTS.MAX_TWEET_LENGTH)
    .slice(0, DEFAULTS.MAX_THREAD_LENGTH);

  if (tweets.length === 0) {
    // Fallback: return the whole content as a single tweet
    const truncated = content.slice(0, env.MAX_TWEET_LENGTH - 3) + '...';
    return { tweet: truncated, isThread: false, threadTweets: [] };
  }

  return {
    tweet: tweets[0],
    isThread: tweets.length > 1,
    threadTweets: tweets,
  };
}
