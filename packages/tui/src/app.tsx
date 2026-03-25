import { useState, useEffect, useCallback } from 'react';
import { Box, useApp, useInput, useStdout } from 'ink';
import { StatusBar } from './components/status-bar.js';
import { MessageList } from './components/message-list.js';
import { InputBar } from './components/input-bar.js';
import { SchedulePanel } from './components/schedule-panel.js';
import { AnalyticsPanel } from './components/analytics-panel.js';
import { useChat } from './hooks/use-chat.js';
import { useCommands } from './hooks/use-commands.js';
import { getEnv } from '@poxter/core';
import { initDatabase, getPrisma } from '@poxter/db';

export function App() {
  const { exit } = useApp();
  const { stdout } = useStdout();
  const [status, setStatus] = useState('Initializing...');
  const [provider, setProvider] = useState('');
  const [scheduleItems, setScheduleItems] = useState<
    { id: string; scheduledAt: string; topic: string; status: string }[]
  >([]);
  const [analytics, setAnalytics] = useState({
    totalTweets: 0,
    totalLikes: 0,
    totalRetweets: 0,
  });

  const { messages, isStreaming, sendMessage, addMessage, clearMessages, abort } =
    useChat();
  const { executeCommand } = useCommands(addMessage, clearMessages);

  // Initialize
  useEffect(() => {
    (async () => {
      try {
        setStatus('Connecting to database...');
        const env = getEnv();
        setProvider(env.AI_PROVIDER);
        await initDatabase();

        setStatus('Loading data...');
        const db = getPrisma();

        const [items, tweets] = await Promise.all([
          db.scheduleItem.findMany({
            where: { status: 'pending' },
            orderBy: { scheduledAt: 'asc' },
            take: 6,
          }),
          db.postedTweet.findMany({ orderBy: { postedAt: 'desc' }, take: 20 }),
        ]);

        setScheduleItems(
          items.map((i) => ({
            id: i.id,
            scheduledAt: i.scheduledAt.toISOString(),
            topic: i.topic,
            status: i.status,
          })),
        );

        const totalLikes = tweets.reduce((s, t) => s + t.likes, 0);
        const totalRetweets = tweets.reduce((s, t) => s + t.retweets, 0);
        setAnalytics({
          totalTweets: await db.postedTweet.count(),
          totalLikes,
          totalRetweets,
        });

        setStatus('Ready');
      } catch (error) {
        setStatus(`Error: ${error instanceof Error ? error.message : String(error)}`);
        addMessage({
          role: 'system',
          content: `Init error: ${error instanceof Error ? error.message : String(error)}`,
        });
      }
    })();
  }, []);

  // Handle input
  const handleSubmit = useCallback(
    (value: string) => {
      if (!value.trim()) return;

      // Parse slash commands
      if (value.startsWith('/')) {
        const spaceIdx = value.indexOf(' ');
        const command = spaceIdx === -1 ? value.slice(1) : value.slice(1, spaceIdx);
        const args = spaceIdx === -1 ? '' : value.slice(spaceIdx + 1);
        executeCommand(command.toLowerCase(), args);
        return;
      }

      // Regular chat message
      sendMessage(value);
    },
    [executeCommand, sendMessage],
  );

  // Global keyboard shortcuts
  useInput((input, key) => {
    if (key.ctrl && input === 'c') {
      exit();
    }
    if (key.ctrl && input === 'l') {
      clearMessages();
    }
    if (key.escape && isStreaming) {
      abort();
    }
  });

  const columns = stdout.columns || 80;
  const sidebarWidth = 22;
  const chatWidth = columns - sidebarWidth - 3;

  return (
    <Box flexDirection="column" width={columns}>
      {/* Status bar */}
      <StatusBar provider={provider} status={status} isStreaming={isStreaming} />

      {/* Main content area */}
      <Box flexDirection="row" flexGrow={1}>
        {/* Sidebar */}
        <Box flexDirection="column" width={sidebarWidth}>
          <SchedulePanel items={scheduleItems} />
          <AnalyticsPanel
            totalTweets={analytics.totalTweets}
            totalLikes={analytics.totalLikes}
            totalRetweets={analytics.totalRetweets}
          />
        </Box>

        {/* Chat area */}
        <Box flexDirection="column" width={chatWidth} marginLeft={1}>
          <MessageList messages={messages} isStreaming={isStreaming} />
        </Box>
      </Box>

      {/* Input bar */}
      <InputBar onSubmit={handleSubmit} isStreaming={isStreaming} />
    </Box>
  );
}
