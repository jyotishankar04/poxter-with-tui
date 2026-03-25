import { getEnv, getLogger, AI_MODELS } from '@poxter/core';
import type { BaseChatModel } from '@langchain/core/language_models/chat_models';

const logger = getLogger();

export async function createLLM(): Promise<BaseChatModel> {
  const env = getEnv();

  logger.info('Creating LLM instance', { provider: env.AI_PROVIDER });

  switch (env.AI_PROVIDER) {
    case 'openai': {
      if (!env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is required when AI_PROVIDER=openai');
      }
      const { ChatOpenAI } = await import('@langchain/openai');
      return new ChatOpenAI({
        model: AI_MODELS.openai[0],
        temperature: 0.7,
        apiKey: env.OPENAI_API_KEY,
        maxRetries: 2,
      });
    }

    case 'anthropic': {
      if (!env.ANTHROPIC_API_KEY) {
        throw new Error('ANTHROPIC_API_KEY is required when AI_PROVIDER=anthropic');
      }
      const { ChatAnthropic } = await import('@langchain/anthropic');
      return new ChatAnthropic({
        model: AI_MODELS.anthropic[0],
        temperature: 0.7,
        apiKey: env.ANTHROPIC_API_KEY,
        maxRetries: 2,
      });
    }

    case 'ollama': {
      const { ChatOllama } = await import('@langchain/ollama');
      return new ChatOllama({
        model: env.OLLAMA_MODEL,
        baseUrl: env.OLLAMA_BASE_URL,
        temperature: 0.7,
      });
    }

    default:
      throw new Error(`Unknown AI provider: ${env.AI_PROVIDER}`);
  }
}

export async function createLLMWithModel(modelName: string): Promise<BaseChatModel> {
  const env = getEnv();

  if (env.AI_PROVIDER === 'openai') {
    const { ChatOpenAI } = await import('@langchain/openai');
    return new ChatOpenAI({
      model: modelName,
      temperature: 0.7,
      apiKey: env.OPENAI_API_KEY,
      maxRetries: 2,
    });
  }

  if (env.AI_PROVIDER === 'anthropic') {
    const { ChatAnthropic } = await import('@langchain/anthropic');
    return new ChatAnthropic({
      model: modelName,
      temperature: 0.7,
      apiKey: env.ANTHROPIC_API_KEY,
      maxRetries: 2,
    });
  }

  const { ChatOllama } = await import('@langchain/ollama');
  return new ChatOllama({
    model: modelName,
    baseUrl: env.OLLAMA_BASE_URL,
    temperature: 0.7,
  });
}
