import winston from 'winston';
import { getEnv } from '../config/env.js';

let logger: winston.Logger | null = null;

export function getLogger(): winston.Logger {
  if (logger) return logger;

  const env = getEnv();

  logger = winston.createLogger({
    level: env.LOG_LEVEL,
    format: winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true }),
      winston.format.json(),
    ),
    defaultMeta: { service: 'poxter' },
    transports: [
      new winston.transports.File({
        filename: 'logs/error.log',
        level: 'error',
        maxsize: 5 * 1024 * 1024,
        maxFiles: 3,
      }),
      new winston.transports.File({
        filename: 'logs/combined.log',
        maxsize: 10 * 1024 * 1024,
        maxFiles: 5,
      }),
    ],
  });

  // Always log to console (TUI will capture via stdout)
  logger.add(
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.printf(({ timestamp, level, message, ...meta }) => {
          const metaStr = Object.keys(meta).length > 1 && Object.keys(meta)[0] !== 'service'
            ? ` ${JSON.stringify(meta)}`
            : '';
          return `${timestamp} [${level}]: ${message}${metaStr}`;
        }),
      ),
    }),
  );

  return logger;
}

export function logTweet(action: string, data: Record<string, unknown>): void {
  const log = getLogger();
  log.info(`Tweet ${action}`, { ...data, category: 'tweet' });
}

export function logSchedule(
  action: string,
  data: Record<string, unknown>,
): void {
  const log = getLogger();
  log.info(`Schedule ${action}`, { ...data, category: 'schedule' });
}

export function logError(
  message: string,
  error: unknown,
  meta?: Record<string, unknown>,
): void {
  const log = getLogger();
  log.error(message, {
    error: error instanceof Error ? error.message : String(error),
    stack: error instanceof Error ? error.stack : undefined,
    ...meta,
  });
}
