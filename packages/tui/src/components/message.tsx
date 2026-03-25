import { Box, Text } from 'ink';
import type { ReactNode } from 'react';

interface MessageViewProps {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  isLast: boolean;
  isStreaming: boolean;
}

export function MessageView({ role, content, isLast, isStreaming }: MessageViewProps): ReactNode {
  const color =
    role === 'user'
      ? 'cyan'
      : role === 'system'
        ? 'yellow'
        : role === 'tool'
          ? 'magenta'
          : 'green';

  const prefix =
    role === 'user'
      ? '>'
      : role === 'system'
        ? '*'
        : role === 'tool'
          ? '#'
          : '*';

  return (
    <Box marginBottom={1} flexDirection="column">
      <Box>
        <Text color={color} bold>
          {prefix}{' '}
        </Text>
        <Text color={color} wrap="wrap">
          {content}
        </Text>
        {isLast && isStreaming && <Text color="yellow">|</Text>}
      </Box>
    </Box>
  );
}
