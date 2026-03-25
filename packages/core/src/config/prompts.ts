import type { TweetTone } from '../types/index.js';

const TWEET_SYSTEM_PROMPT = `You are a social media content expert. Your job is to write engaging, concise tweets.
Rules:
- Maximum 280 characters (strictly enforced)
- Write original content, never plagiarize
- Include 1-2 relevant hashtags when appropriate
- Be authentic and add value
- No misleading or clickbait content`;

const TONE_INSTRUCTIONS: Record<TweetTone, string> = {
  casual:
    'Write in a casual, friendly tone. Use conversational language. Emojis are OK where natural.',
  professional:
    'Write in a professional, authoritative tone. Clear and informative. No emojis.',
  newsy:
    'Write like a tech journalist. Lead with the most important fact. Objective and factual.',
  technical:
    'Write for a technical audience. Use precise terminology. Focus on the technical details.',
};

const THREAD_PROMPT = `You are creating a Twitter/X thread. Break the content into 2-3 tweets.
Rules:
- Each tweet must be ≤280 characters
- Number them (1/, 2/, 3/) or use a natural flow
- Each tweet should be valuable on its own
- End with a call-to-action or summary`;

export function getTweetPrompt(
  topic: string,
  tone: TweetTone,
  research?: string,
): string {
  const parts = [TWEET_SYSTEM_PROMPT, '', TONE_INSTRUCTIONS[tone]];

  if (research) {
    parts.push('', 'Research context:', research);
  }

  parts.push('', `Write a tweet about: ${topic}`);

  return parts.join('\n');
}

export function getThreadPrompt(
  topic: string,
  tone: TweetTone,
  research?: string,
): string {
  const parts = [THREAD_PROMPT, '', TONE_INSTRUCTIONS[tone]];

  if (research) {
    parts.push('', 'Research context:', research);
  }

  parts.push('', `Create a thread about: ${topic}`);

  return parts.join('\n');
}

export function getResearchPrompt(topic: string): string {
  return `Research the latest news and trends about: ${topic}
Summarize the key findings in 3-5 bullet points. Focus on recent developments, not historical context.`;
}

export function getConversationPrompt(): string {
  return `You are Poxter, an AI assistant specialized in Twitter/X content creation.
You can help users:
- Draft tweets and threads
- Research trending topics
- Schedule posts
- Analyze engagement

Be helpful, concise, and proactive. When a user asks you to post something, always show a preview first unless they explicitly ask to skip preview.`;
}
