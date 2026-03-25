import { HumanMessage, SystemMessage, AIMessage } from '@langchain/core/messages';
import { getLogger, getConversationPrompt } from '@poxter/core';
import { createLLM } from './llm-factory.js';

const logger = getLogger();

export interface ChatResponse {
  content: string;
  toolCalls?: { name: string; args: Record<string, unknown> }[];
}

export async function chat(
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[],
): Promise<ChatResponse> {
  const llm = await createLLM();

  const langchainMessages = [
    new SystemMessage(getConversationPrompt()),
    ...messages.map((m) => {
      if (m.role === 'user') return new HumanMessage(m.content);
      if (m.role === 'assistant') return new AIMessage(m.content);
      return new SystemMessage(m.content);
    }),
  ];

  const response = await llm.invoke(langchainMessages);

  const content =
    typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);

  return { content: content.trim() };
}

export async function* chatStream(
  messages: { role: 'user' | 'assistant' | 'system'; content: string }[],
): AsyncGenerator<string> {
  const llm = await createLLM();

  const langchainMessages = [
    new SystemMessage(getConversationPrompt()),
    ...messages.map((m) => {
      if (m.role === 'user') return new HumanMessage(m.content);
      if (m.role === 'assistant') return new AIMessage(m.content);
      return new SystemMessage(m.content);
    }),
  ];

  const stream = await llm.stream(langchainMessages);

  for await (const chunk of stream) {
    const content =
      typeof chunk.content === 'string'
        ? chunk.content
        : '';
    if (content) yield content;
  }
}
