import React, { useState, useEffect, useRef } from 'react';
import { Box, Text, useInput, useStdout } from 'ink';
import { MessageView } from './message.js';

interface Message {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
}

interface MessageListProps {
  messages: Message[];
  isStreaming: boolean;
}

export function MessageList({ messages, isStreaming }: MessageListProps) {
  const { stdout } = useStdout();
  const [scrollOffset, setScrollOffset] = useState(0);
  const autoScrollRef = useRef(true);

  const viewportHeight = (stdout.rows || 24) - 8;
  const maxOffset = Math.max(0, messages.length - viewportHeight);

  useEffect(() => {
    if (autoScrollRef.current) {
      setScrollOffset(maxOffset);
    }
  }, [messages.length, maxOffset]);

  useInput((_input, key) => {
    if (key.upArrow) {
      autoScrollRef.current = false;
      setScrollOffset((prev) => Math.max(0, prev - 1));
    }
    if (key.downArrow) {
      setScrollOffset((prev) => {
        const next = Math.min(maxOffset, prev + 1);
        if (next >= maxOffset) autoScrollRef.current = true;
        return next;
      });
    }
    if (key.pageUp) {
      autoScrollRef.current = false;
      setScrollOffset((prev) => Math.max(0, prev - viewportHeight));
    }
    if (key.pageDown) {
      setScrollOffset((prev) => {
        const next = Math.min(maxOffset, prev + viewportHeight);
        if (next >= maxOffset) autoScrollRef.current = true;
        return next;
      });
    }
  });

  const visible = messages.slice(scrollOffset, scrollOffset + viewportHeight);
  const hasMoreAbove = scrollOffset > 0;
  const hasMoreBelow = scrollOffset + viewportHeight < messages.length;

  return (
    <Box flexDirection="column" flexGrow={1} paddingX={1}>
      {hasMoreAbove && (
        <Text dimColor> {scrollOffset} more messages above (Up/PgUp)</Text>
      )}
      {visible.map((msg, i) => (
        <MessageView
          key={`${scrollOffset + i}`}
          role={msg.role}
          content={msg.content}
          isLast={scrollOffset + i === messages.length - 1}
          isStreaming={isStreaming}
        />
      ))}
      {hasMoreBelow && (
        <Text dimColor>
          {' '}
          {messages.length - scrollOffset - viewportHeight} more below (Down/PgDn)
        </Text>
      )}
      {messages.length === 0 && (
        <Box flexDirection="column" paddingY={1}>
          <Text color="cyan" bold>
            Welcome to Poxter
          </Text>
          <Text> </Text>
          <Text dimColor>
            Chat with me about tweets, or use slash commands:
          </Text>
          <Text dimColor> /post - Post a tweet</Text>
          <Text dimColor> /generate - Generate tweet preview</Text>
          <Text dimColor> /sync - Research trending topics</Text>
          <Text dimColor> /schedule - Manage scheduled posts</Text>
          <Text dimColor> /analytics - View engagement stats</Text>
          <Text dimColor> /help - Show all commands</Text>
          <Text> </Text>
          <Text dimColor>Type anything to start chatting...</Text>
        </Box>
      )}
    </Box>
  );
}
