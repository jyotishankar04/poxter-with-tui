#!/usr/bin/env node

import { render } from 'ink';
import { App } from './app.js';

// Set TUI mode flag to suppress console logging
process.env.POXTER_TUI = '1';

// Ensure unhandled errors are caught
process.on('uncaughtException', (error) => {
  console.error('Uncaught exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (error) => {
  console.error('Unhandled rejection:', error);
  process.exit(1);
});

render(<App />, {
  exitOnCtrlC: false,
  patchConsole: false,
});
