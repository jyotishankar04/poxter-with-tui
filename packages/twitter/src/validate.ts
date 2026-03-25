import axios from 'axios';
import { getEnv, getLogger } from '@poxter/core';
import { getPrisma } from '@poxter/db';
import { getAuthMethod, getTwitterClient, initOAuth2ClientFromDB } from './auth.js';
import type { AuthMethod } from './auth.js';

const logger = getLogger();

export interface AuthStatus {
  method: AuthMethod;
  canPost: boolean;
  canRead: boolean;
  username?: string;
  userId?: string;
  tokenExpiresAt?: string;
  error?: string;
}

export async function getAuthStatus(): Promise<AuthStatus> {
  const env = getEnv();
  const method = getAuthMethod();

  // Check DB for OAuth 2.0 tokens
  try {
    const db = getPrisma();
    const tokenRecord = await db.authToken.findFirst({
      where: { provider: 'twitter' },
    });

    if (tokenRecord && tokenRecord.authMethod === 'oauth2') {
      return {
        method: 'oauth2',
        canPost: true,
        canRead: true,
        username: tokenRecord.username || undefined,
        userId: tokenRecord.userId || undefined,
        tokenExpiresAt: tokenRecord.expiresAt?.toISOString(),
      };
    }
  } catch {}

  // Check .env credentials
  if (env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET && env.X_API_KEY && env.X_API_SECRET) {
    return {
      method: 'oauth1a',
      canPost: true,
      canRead: true,
    };
  }

  if (env.X_BEARER_TOKEN) {
    return {
      method: 'bearer',
      canPost: false,
      canRead: true,
      error: 'App-only Bearer token cannot post tweets. Run /auth to authorize.',
    };
  }

  return {
    method: 'none',
    canPost: false,
    canRead: false,
    error: 'No X API credentials configured. Add credentials to .env or run /auth.',
  };
}

export async function validateCredentials(): Promise<boolean> {
  try {
    // Try loading OAuth 2.0 client from DB first
    let client = await initOAuth2ClientFromDB();
    if (!client) {
      client = await getTwitterClient();
    }

    const response = await client.get('/users/me');
    return !!response.data?.data?.id;
  } catch (error) {
    logger.warn('Credential validation failed', { error: String(error) });
    return false;
  }
}

export async function getCurrentUser(): Promise<{ id: string; username: string } | null> {
  try {
    let client = await initOAuth2ClientFromDB();
    if (!client) {
      client = await getTwitterClient();
    }

    const response = await client.get('/users/me', {
      params: { 'user.fields': 'id,username,name' },
    });

    const user = response.data?.data;
    if (!user) return null;

    return { id: user.id, username: user.username };
  } catch {
    return null;
  }
}
