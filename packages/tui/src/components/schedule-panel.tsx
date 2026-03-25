import { Box, Text } from 'ink';
import type { ReactNode } from 'react';

interface SchedulePanelProps {
  items: {
    id: string;
    scheduledAt: string;
    topic: string;
    status: string;
  }[];
}

export function SchedulePanel({ items }: SchedulePanelProps): ReactNode {
  const pending = items.filter((i) => i.status === 'pending');

  return (
    <Box flexDirection="column" borderStyle="single" borderColor="yellow" paddingX={1}>
      <Text bold color="yellow">
        SCHEDULE
      </Text>
      <Text dimColor>{'─'.repeat(18)}</Text>
      {pending.length === 0 ? (
        <Text dimColor> No pending items</Text>
      ) : (
        pending.slice(0, 6).map((item) => {
          const time = new Date(item.scheduledAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
          return (
            <Box key={item.id} flexDirection="column">
              <Text>
                {' '}
                <Text color="cyan">{time}</Text>{' '}
                {item.topic.slice(0, 14)}
              </Text>
              <Text dimColor> {item.status}</Text>
            </Box>
          );
        })
      )}
    </Box>
  );
}
