import { useCallback } from 'react';
import { getPrisma } from '@poxter/db';
import { generateTweet } from '@poxter/ai';
import { postTweet, resetClient } from '@poxter/twitter';
import { getEnv } from '@poxter/core';
import type { ChatMessage } from './use-chat.js';

interface CommandHandler {
  (args: string): Promise<void>;
}

export function useCommands(
  addMessage: (msg: ChatMessage) => void,
  clearMessages: () => void,
) {
  const help: CommandHandler = async () => {
    addMessage({
      role: 'system',
      content: [
        'Available commands:',
        ' /auth               - Authenticate with X (OAuth 2.0)',
        ' /auth status        - Show auth status',
        ' /auth revoke        - Remove stored tokens',
        ' /post [text]        - Post a tweet',
        ' /generate [topic]   - Generate tweet preview',
        ' /schedule           - List scheduled posts',
        ' /analytics          - Show engagement stats',
        ' /config             - Show current config',
        ' /clear              - Clear chat history',
        ' /help               - Show this help',
        ' /quit               - Exit',
      ].join('\n'),
    });
  };

  const post: CommandHandler = async (args) => {
    const env = getEnv();
    if (!args) {
      addMessage({ role: 'system', content: 'Usage: /post [text or topic]' });
      return;
    }
    addMessage({ role: 'system', content: 'Generating tweet...' });
    try {
      const result = await generateTweet(args, env.DEFAULT_TONE);
      addMessage({ role: 'assistant', content: `Draft: "${result.tweet}"` });
      if (env.DRY_RUN) {
        addMessage({ role: 'system', content: 'DRY RUN - set DRY_RUN=false to post' });
        return;
      }
      const postResult = await postTweet(result.tweet);
      if (postResult.success) {
        const db = getPrisma();
        await db.postedTweet.create({
          data: { tweetId: postResult.tweetId!, text: result.tweet, topic: 'manual', tone: env.DEFAULT_TONE },
        });
        addMessage({ role: 'system', content: `Posted! ID: ${postResult.tweetId}` });
      } else {
        addMessage({ role: 'system', content: `Failed: ${postResult.error}` });
      }
    } catch (error) {
      addMessage({ role: 'system', content: `Error: ${error instanceof Error ? String(error) : String(error)}` });
    }
  };

  const generate: CommandHandler = async (args) => {
    const env = getEnv();
    const topic = args || 'trending tech news';
    addMessage({ role: 'system', content: `Generating for: "${topic}"` });
    try {
      const result = await generateTweet(topic, env.DEFAULT_TONE);
      addMessage({
        role: 'assistant',
        content: result.isThread
          ? `Thread:\n${result.threadTweets.map((t, i) => `${i + 1}/${result.threadTweets.length}: ${t}`).join('\n\n')}`
          : `Preview: "${result.tweet}"`,
      });
    } catch (error) {
      addMessage({ role: 'system', content: `Error: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  const sync: CommandHandler = async () => {
    addMessage({ role: 'system', content: 'Use /post [topic] to research and post.' });
  };

  const schedule: CommandHandler = async () => {
    const db = getPrisma();
    const items = await db.scheduleItem.findMany({ orderBy: { scheduledAt: 'asc' }, take: 10 });
    if (items.length === 0) {
      addMessage({ role: 'system', content: 'No scheduled posts.' });
      return;
    }
    const list = items.map((i) => {
      const t = new Date(i.scheduledAt).toLocaleTimeString();
      return ` ${i.status === 'posted' ? '+' : i.status === 'failed' ? '!' : '-'} ${t} | ${i.topic}`;
    }).join('\n');
    addMessage({ role: 'system', content: `Scheduled:\n${list}` });
  };

  const analytics: CommandHandler = async () => {
    const db = getPrisma();
    const [total, tweets] = await Promise.all([
      db.postedTweet.count(),
      db.postedTweet.findMany({ orderBy: { postedAt: 'desc' }, take: 10 }),
    ]);
    const likes = tweets.reduce((s, t) => s + t.likes, 0);
    const rts = tweets.reduce((s, t) => s + t.retweets, 0);
    addMessage({ role: 'system', content: `Tweets: ${total} | Loves: ${likes} | RTs: ${rts}` });
  };

  const config: CommandHandler = async () => {
    const env = getEnv();
addMessage({
        role: 'system',
        content: `AI: ${env.AI_PROVIDER} | Tone: ${env.DEFAULT_TONE} | Dry: ${env.DRY_RUN}`,
      });
  };

  const auth: CommandHandler = async (args) => {
    const env = getEnv();
    const db = getPrisma();

    if (args === 'status') {
      const token = await db.authToken.findUnique({ where: { id: 'twitter' } });
      if (!token) {
        addMessage({ role: 'system', content: 'Not authenticated. Run /auth to start.' });
        return;
      }
      const expired = token.expiresAt && new Date(token.expiresAt) < new Date();
      addMessage({
        role: 'system',
        content: `@${token.username} | ${token.authMethod} | ${expired ? 'EXPIRED' : 'OK'}`,
      });
      return;
    }

    if (args === 'revoke') {
      await db.authToken.deleteMany({ where: { id: 'twitter' } });
      addMessage({ role: 'system', content: 'Tokens cleared.' });
      return;
    }

    if (!env.OAUTH_CLIENT_ID) {
      addMessage({
        role: 'system',
        content: 'Configure in .env:\nOAUTH_CLIENT_ID=your-id\nThen restart and run /auth',
      });
      return;
    }

    try {
      addMessage({ role: 'system', content: 'Starting OAuth flow...' });

      const response = await fetch('http://localhost:3000/auth/start');
      const result = await response.json() as { success: boolean; data?: { authUrl: string }; error?: string };

      if (!result.success) {
        addMessage({ role: 'system', content: `Error: ${result.error}` });
        return;
      }

      const authUrl = result.data?.authUrl;
      if (!authUrl) {
        addMessage({ role: 'system', content: 'Error: No auth URL returned' });
        return;
      }

      addMessage({ role: 'system', content: `Opening browser...\n${authUrl}` });

      const open = (await import('open')).default;
      await open(authUrl);
    } catch (error) {
      addMessage({ role: 'system', content: `Error: ${error instanceof Error ? error.message : String(error)}` });
    }
  };

  const executeCommand = useCallback((command: string, args: string) => {
    switch (command) {
      case 'help': return help(args);
      case 'auth': return auth(args);
      case 'post': return post(args);
      case 'generate': return generate(args);
      case 'sync': return sync(args);
      case 'schedule': return schedule(args);
      case 'analytics': return analytics(args);
      case 'config': return config(args);
      case 'clear': clearMessages(); return Promise.resolve();
      case 'quit': process.exit(0);
      default:
        addMessage({ role: 'system', content: `Unknown: /${command}. /help for commands.` });
        return Promise.resolve();
    }
  }, [clearMessages, addMessage]);

  return { executeCommand };
}