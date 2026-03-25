import { PrismaClient } from '@prisma/client';
import { resolve, dirname } from 'path';
import { mkdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';

let prisma: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (prisma) return prisma;

  // Ensure data directory exists for SQLite
  const dbUrl = process.env.DATABASE_URL || 'file:./data/poxter.db';
  if (dbUrl.startsWith('file:')) {
    const dbPath = dbUrl.replace('file:', '');
    const dir = dirname(resolve(process.cwd(), dbPath));
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  }

  prisma = new PrismaClient({
    datasources: {
      db: { url: dbUrl },
    },
    log: process.env.LOG_LEVEL === 'debug' ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

  return prisma;
}

export async function initDatabase(): Promise<PrismaClient> {
  const db = getPrisma();

  // Apply SQLite performance pragmas (wrap in try-catch as some pragmas may fail on certain SQLite versions)
  try {
    await db.$executeRawUnsafe('PRAGMA journal_mode = WAL');
  } catch {}
  try {
    await db.$executeRawUnsafe('PRAGMA synchronous = NORMAL');
  } catch {}
  try {
    await db.$executeRawUnsafe('PRAGMA busy_timeout = 5000');
  } catch {}
  try {
    await db.$executeRawUnsafe('PRAGMA foreign_keys = ON');
  } catch {}
  try {
    await db.$executeRawUnsafe('PRAGMA cache_size = -64000');
  } catch {}

  // Ensure default settings exist
  const settings = await db.appSettings.findUnique({ where: { id: 1 } });
  if (!settings) {
    await db.appSettings.create({
      data: {
        id: 1,
        aiProvider: process.env.AI_PROVIDER || 'openai',
        defaultTone: process.env.DEFAULT_TONE || 'professional',
        enableThreads: process.env.ENABLE_THREADS !== 'false',
        dryRun: process.env.DRY_RUN === 'true',
      },
    });
  }

  return db;
}

export async function disconnectDatabase(): Promise<void> {
  if (prisma) {
    await prisma.$disconnect();
    prisma = null;
  }
}

export { PrismaClient };
export type {
  ScheduleItem,
  PostedTweet,
  Conversation,
  ChatMessage,
  ResearchCache,
  AppSettings,
  AuthToken,
} from '@prisma/client';
