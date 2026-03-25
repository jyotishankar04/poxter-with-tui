import { useState, useCallback, useRef } from 'react';
import { chatStream } from '@poxter/ai';

export interface ChatMessage {
  role: 'user' | 'assistant' | 'system' | 'tool';
  content: string;
}

export function useChat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const abortRef = useRef(false);

  const addMessage = useCallback((msg: ChatMessage) => {
    setMessages((prev) => [...prev, msg]);
  }, []);

  const clearMessages = useCallback(() => {
    setMessages([]);
  }, []);

  const sendMessage = useCallback(
    async (userInput: string) => {
      addMessage({ role: 'user', content: userInput });
      addMessage({ role: 'assistant', content: '' });
      setIsStreaming(true);
      abortRef.current = false;

      try {
        const chatMessages = [
          ...messages.map((m) => ({
            role: (m.role === 'tool' ? 'system' : m.role) as 'user' | 'assistant' | 'system',
            content: m.content,
          })),
          { role: 'user' as const, content: userInput },
        ];

        const stream = chatStream(chatMessages);

        for await (const chunk of stream) {
          if (abortRef.current) break;

          setMessages((prev) => {
            const updated = [...prev];
            const last = updated[updated.length - 1];
            if (last?.role === 'assistant') {
              updated[updated.length - 1] = {
                ...last,
                content: last.content + chunk,
              };
            }
            return updated;
          });
        }
      } catch (error) {
        setMessages((prev) => {
          const updated = [...prev];
          const last = updated[updated.length - 1];
          if (last?.role === 'assistant' && !last.content) {
            updated[updated.length - 1] = {
              ...last,
              content: `Error: ${error instanceof Error ? error.message : String(error)}`,
            };
          }
          return updated;
        });
      } finally {
        setIsStreaming(false);
      }
    },
    [messages, addMessage],
  );

  const abort = useCallback(() => {
    abortRef.current = true;
    setIsStreaming(false);
  }, []);

  return { messages, isStreaming, sendMessage, addMessage, clearMessages, abort };
}
