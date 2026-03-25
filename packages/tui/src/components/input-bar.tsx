import { useState, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import TextInput from 'ink-text-input';
import type { ReactNode } from 'react';

interface InputBarProps {
  onSubmit: (value: string) => void;
  isStreaming: boolean;
}

const COMMANDS = [
  '/auth',
  '/post',
  '/generate',
  '/sync',
  '/schedule',
  '/config',
  '/analytics',
  '/model',
  '/clear',
  '/help',
  '/quit',
];

export function InputBar({ onSubmit, isStreaming }: InputBarProps): ReactNode {
  const [input, setInput] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  const handleInputChange = useCallback((value: string) => {
    setInput(value);

    if (value.startsWith('/') && !value.includes(' ')) {
      const partial = value.slice(1).toLowerCase();
      const matches = COMMANDS.filter((cmd) => cmd.slice(1).startsWith(partial));
      setSuggestions(matches);
      setShowSuggestions(matches.length > 0 && matches[0] !== value);
    } else {
      setShowSuggestions(false);
    }
  }, []);

  const handleSubmit = useCallback(() => {
    if (!input.trim() || isStreaming) return;
    onSubmit(input.trim());
    setInput('');
    setShowSuggestions(false);
  }, [input, isStreaming, onSubmit]);

  useInput((key, keyObj) => {
    if (keyObj.tab && showSuggestions && suggestions.length > 0) {
      setInput(suggestions[0]);
      setShowSuggestions(false);
    }
  });

  return (
    <Box flexDirection="column" borderStyle="single" borderColor="blue" paddingX={1}>
      {showSuggestions && (
        <Box>
          <Text color="yellow" dimColor>
            {suggestions.join('  ')} (Tab to complete)
          </Text>
        </Box>
      )}
      <Box>
        <Text color="blue">{'>'} </Text>
        <TextInput
          value={input}
          onChange={handleInputChange}
          onSubmit={handleSubmit}
          placeholder={
            isStreaming
              ? 'Generating... (Esc to cancel)'
              : 'Type a message or /command...'
          }
          showCursor={!isStreaming}
        />
      </Box>
    </Box>
  );
}
