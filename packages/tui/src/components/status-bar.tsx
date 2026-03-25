import { Box, Text } from 'ink';
import type { ReactNode } from 'react';

interface StatusBarProps {
  provider: string;
  status: string;
  isStreaming: boolean;
}

export function StatusBar({ provider, status, isStreaming }: StatusBarProps): ReactNode {
  return (
    <Box borderStyle="single" borderColor="gray" paddingX={1} height={1} justifyContent="space-between">
      <Box>
        <Text bold color="cyan"> Poxter </Text>
        <Text dimColor>| </Text>
        <Text color="yellow">{provider}</Text>
        <Text dimColor> | </Text>
        {isStreaming ? (
          <Text color="green">Generating...</Text>
        ) : (
          <Text color="green">{status}</Text>
        )}
      </Box>
      <Text dimColor>Ctrl+C quit | /help</Text>
    </Box>
  );
}
