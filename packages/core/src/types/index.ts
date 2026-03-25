export interface ScheduleItem {
  id: string;
  scheduledAt: string;
  topic: string;
  text: string | null;
  autoGenerate: boolean;
  researchFirst: boolean;
  tone: TweetTone;
  status: ScheduleStatus;
  postedTweetId: string | null;
  error: string | null;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
}

export type ScheduleStatus = 'pending' | 'processing' | 'posted' | 'failed';
export type TweetTone = 'casual' | 'professional' | 'newsy' | 'technical';

export interface PostedTweet {
  id: string;
  tweetId: string;
  text: string;
  topic: string;
  tone: string;
  likes: number;
  retweets: number;
  impressions: number;
  replies: number;
  postedAt: string;
  metricsUpdatedAt: string | null;
}

export interface TweetResult {
  success: boolean;
  tweetId?: string;
  text: string;
  error?: string;
}

export interface ThreadTweet {
  text: string;
  replyToId?: string;
}

export interface ResearchResult {
  topic: string;
  webResults: WebSearchResult[];
  twitterResults: TwitterSearchResult[];
  trends: TrendResult[];
  timestamp: string;
}

export interface WebSearchResult {
  title: string;
  url: string;
  snippet: string;
  source: string;
}

export interface TwitterSearchResult {
  id: string;
  text: string;
  authorId: string;
  createdAt: string;
  likeCount: number;
  retweetCount: number;
}

export interface TrendResult {
  name: string;
  tweetVolume: number | null;
  url: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
  toolName?: string | null;
  toolArgs?: string | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string | null;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface AppSettings {
  id: number;
  aiProvider: string;
  defaultTone: TweetTone;
  enableThreads: boolean;
  dryRun: boolean;
  updatedAt: string;
}

export interface AnalyticsSummary {
  totalTweets: number;
  totalLikes: number;
  totalRetweets: number;
  totalImpressions: number;
  topTopics: { topic: string; engagement: number }[];
  bestPostingTimes: { hour: number; engagement: number }[];
}
