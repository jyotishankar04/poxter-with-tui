import { Box, Text } from 'ink';
import type { ReactNode } from 'react';

interface AnalyticsPanelProps {
  totalTweets: number;
  totalLikes: number;
  totalRetweets: number;
}

export function AnalyticsPanel({
  totalTweets,
  totalLikes,
  totalRetweets,
}: AnalyticsPanelProps): ReactNode {
  return (
    <Box flexDirection="column" borderStyle="single" borderColor="green" paddingX={1}>
      <Text bold color="green">
        STATS
      </Text>
      <Text dimColor>{'─'.repeat(18)}</Text>
      <Text>
        {' '}
        <Text color="cyan">{totalTweets}</Text> tweets
      </Text>
      <Text>
        {' '}
        <Text color="red">{totalLikes}</Text> likes
      </Text>
      <Text>
        {' '}
        <Text color="green">{totalRetweets}</Text> retweets
      </Text>
    </Box>
  );
}
