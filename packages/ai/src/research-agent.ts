import {
  StateGraph,
  Annotation,
  START,
  END,
} from '@langchain/langgraph';
import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import { getLogger } from '@poxter/core';
import { createLLM } from './llm-factory.js';
import { webSearchTool } from './tools/web-search.js';
import { twitterSearchTool } from './tools/twitter-search.js';
import { trendsTool } from './tools/trends.js';

const logger = getLogger();

const ResearchState = Annotation.Root({
  topic: Annotation<string>,
  tone: Annotation<string>,
  webResults: Annotation<string>,
  twitterResults: Annotation<string>,
  trends: Annotation<string>,
  draftTweet: Annotation<string>,
  finalTweet: Annotation<string>,
  isThread: Annotation<boolean>,
  threadTweets: Annotation<string[]>,
});

type ResearchStateType = typeof ResearchState.State;

async function webSearchNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  logger.info('Research agent: searching web', { topic: state.topic });
  try {
    const results = await webSearchTool.invoke({
      query: `latest news ${state.topic}`,
      maxResults: 5,
    });
    return { webResults: results };
  } catch (error) {
    logger.error('Web search failed in agent', { error: String(error) });
    return { webResults: 'No web results available.' };
  }
}

async function twitterSearchNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  logger.info('Research agent: searching Twitter', { topic: state.topic });
  try {
    const [tweets, trends] = await Promise.all([
      twitterSearchTool.invoke({ query: state.topic, maxResults: 10 }),
      trendsTool.invoke({}),
    ]);
    return { twitterResults: tweets, trends };
  } catch (error) {
    logger.error('Twitter search failed in agent', { error: String(error) });
    return { twitterResults: 'No tweet results available.', trends: 'No trends available.' };
  }
}

async function generateTweetNode(state: ResearchStateType): Promise<Partial<ResearchStateType>> {
  logger.info('Research agent: generating tweet', { topic: state.topic, tone: state.tone });

  const llm = await createLLM();

  const systemPrompt = `You are a social media content expert. Generate an engaging tweet based on research.

Rules:
- Maximum 280 characters per tweet
- Write original content, never plagiarize
- Include 1-2 relevant hashtags when appropriate
- Be authentic and add value
- Tone: ${state.tone || 'professional'}

${state.tone === 'casual' ? 'Use casual, friendly language. Emojis OK.' : ''}
${state.tone === 'professional' ? 'Be authoritative and clear. No emojis.' : ''}
${state.tone === 'newsy' ? 'Lead with the most important fact. Objective.' : ''}
${state.tone === 'technical' ? 'Use precise technical terminology.' : ''}

Research context:
Web: ${state.webResults}
Twitter: ${state.twitterResults}
Trends: ${state.trends}`;

  const response = await llm.invoke([
    new SystemMessage(systemPrompt),
    new HumanMessage(`Write a tweet about: ${state.topic}`),
  ]);

  const content =
    typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

  return { draftTweet: content.trim(), finalTweet: content.trim() };
}

export function createResearchAgent() {
  const workflow = new StateGraph(ResearchState)
    .addNode('web_search', webSearchNode)
    .addNode('twitter_search', twitterSearchNode)
    .addNode('generate', generateTweetNode)
    .addEdge(START, 'web_search')
    .addEdge('web_search', 'twitter_search')
    .addEdge('twitter_search', 'generate')
    .addEdge('generate', END);

  return workflow.compile();
}

export async function runResearchAgent(
  topic: string,
  tone: string = 'professional',
): Promise<{ tweet: string; webResults: string; twitterResults: string; trends: string }> {
  const agent = createResearchAgent();

  const result = await agent.invoke({
    topic,
    tone,
    webResults: '',
    twitterResults: '',
    trends: '',
    draftTweet: '',
    finalTweet: '',
    isThread: false,
    threadTweets: [],
  });

  return {
    tweet: result.finalTweet,
    webResults: result.webResults,
    twitterResults: result.twitterResults,
    trends: result.trends,
  };
}
