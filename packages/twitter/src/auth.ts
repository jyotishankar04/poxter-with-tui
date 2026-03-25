import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { createHmac } from 'crypto';
import { getEnv, getLogger } from '@poxter/core';
import { getPrisma } from '@poxter/db';
import { refreshAccessToken } from './oauth.js';

const logger = getLogger();

export type AuthMethod = 'oauth1a' | 'oauth2' | 'bearer' | 'none';

let client: AxiosInstance | null = null;
let currentAuthMethod: AuthMethod = 'none';

export function getAuthMethod(): AuthMethod {
  return currentAuthMethod;
}

export async function getTwitterClient(): Promise<AxiosInstance> {
  if (client) return client;

  const env = getEnv();

  // Check for stored OAuth 2.0 tokens in DB first
  const db = getPrisma();
  const tokenRecord = await db.authToken.findFirst({
    where: { provider: 'twitter', authMethod: 'oauth2' },
  });

  if (tokenRecord) {
    // Check if token is expired and try to refresh
    if (tokenRecord.expiresAt && new Date(tokenRecord.expiresAt) < new Date()) {
      logger.info('OAuth 2.0 token expired, attempting refresh');
      if (tokenRecord.refreshToken && env.OAUTH_CLIENT_ID) {
        try {
          const newTokens = await refreshAccessToken(
            tokenRecord.refreshToken,
            env.OAUTH_CLIENT_ID,
            env.OAUTH_CLIENT_SECRET,
          );
          await db.authToken.update({
            where: { id: tokenRecord.id },
            data: {
              accessToken: newTokens.accessToken,
              refreshToken: newTokens.refreshToken || tokenRecord.refreshToken,
              expiresAt: new Date(Date.now() + newTokens.expiresIn * 1000),
              updatedAt: new Date(),
            },
          });
          tokenRecord.accessToken = newTokens.accessToken;
        } catch {
          logger.error('Token refresh failed. Run /auth to re-authorize.');
        }
      }
    }

    if (tokenRecord.accessToken) {
      currentAuthMethod = 'oauth2';
      logger.info('Using OAuth 2.0 authentication (from stored token)');
      client = axios.create({
        baseURL: 'https://api.x.com/2',
        headers: {
          Authorization: `Bearer ${tokenRecord.accessToken}`,
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      });
      return client;
    }
  }

  // Fall back to env vars
  if (env.X_ACCESS_TOKEN && env.X_ACCESS_SECRET && env.X_API_KEY && env.X_API_SECRET) {
    currentAuthMethod = 'oauth1a';
    logger.info('Using OAuth 1.0a authentication (from .env)');
    client = createOAuth1aClient(env.X_API_KEY, env.X_API_SECRET, env.X_ACCESS_TOKEN, env.X_ACCESS_SECRET);
  } else if (env.X_BEARER_TOKEN) {
    currentAuthMethod = 'bearer';
    logger.info('Using app-only Bearer token (posting disabled)');
    client = createBearerClient(env.X_BEARER_TOKEN);
  } else {
    throw new Error(
      'No X API credentials found.\n' +
      'Option 1 (OAuth 1.0a): Set X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET in .env\n' +
      'Option 2 (OAuth 2.0): Run /auth to authorize via browser\n' +
      'Option 3 (Read-only): Set X_BEARER_TOKEN in .env (cannot post tweets)',
    );
  }

  // Add error interceptor
  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 429) {
        const resetTime = error.response.headers['x-rate-limit-reset'];
        const resetDate = resetTime
          ? new Date(parseInt(resetTime) * 1000)
          : new Date(Date.now() + 15 * 60 * 1000);
        throw new Error(`X API rate limit exceeded. Resets at ${resetDate.toISOString()}`);
      }
      if (error.response?.status === 401) {
        // Try refreshing token if OAuth 2.0
        if (currentAuthMethod === 'oauth2') {
          const refreshed = await tryRefreshOAuth2Token();
          if (refreshed) {
            // Retry the original request
            return axios.request(error.config);
          }
        }
        throw new Error('X API authentication failed. Run /auth to re-authorize.');
      }
      throw error;
    },
  );

  return client;
}

function createBearerClient(bearerToken: string): AxiosInstance {
  return axios.create({
    baseURL: 'https://api.x.com/2',
    headers: {
      Authorization: `Bearer ${bearerToken}`,
      'Content-Type': 'application/json',
    },
    timeout: 30000,
  });
}

function createOAuth1aClient(
  apiKey: string,
  apiSecret: string,
  accessToken: string,
  accessSecret: string,
): AxiosInstance {
  const instance = axios.create({
    baseURL: 'https://api.x.com/2',
    headers: { 'Content-Type': 'application/json' },
    timeout: 30000,
  });

  instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
    const oauthParams = generateOAuth1aParams(apiKey, accessToken);
    const signature = generateOAuth1aSignature(
      config.method?.toUpperCase() || 'GET',
      config.url || '',
      oauthParams,
      config.params,
      apiSecret,
      accessSecret,
      config.baseURL,
    );

    const authHeader = buildOAuth1aHeader(oauthParams, signature);
    config.headers.set('Authorization', authHeader);

    return config;
  });

  return instance;
}

function generateOAuth1aParams(apiKey: string, accessToken: string): Record<string, string> {
  return {
    oauth_consumer_key: apiKey,
    oauth_nonce: Math.random().toString(36).substring(2),
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: accessToken,
    oauth_version: '1.0',
  };
}

function generateOAuth1aSignature(
  method: string,
  url: string,
  oauthParams: Record<string, string>,
  queryParams: Record<string, any> | undefined,
  apiSecret: string,
  accessSecret: string,
  baseURL?: string,
): string {
  // Build full URL
  let fullUrl = url;
  if (baseURL && !url.startsWith('http')) {
    fullUrl = `${baseURL}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  // Collect all parameters
  const allParams: Record<string, string> = { ...oauthParams };

  // Add query params
  if (queryParams) {
    for (const [key, value] of Object.entries(queryParams)) {
      if (value !== undefined && value !== null) {
        allParams[key] = String(value);
      }
    }
  }

  // Parse existing URL params
  const urlObj = new URL(fullUrl);
  urlObj.searchParams.forEach((value, key) => {
    allParams[key] = value;
  });

  // Build parameter string
  const paramString = Object.keys(allParams)
    .sort()
    .map((key) => `${encodeURIComponent(key)}=${encodeURIComponent(allParams[key])}`)
    .join('&');

  // Build signature base string
  const baseUrl = `${urlObj.origin}${urlObj.pathname}`;
  const signatureBase = `${method}&${encodeURIComponent(baseUrl)}&${encodeURIComponent(paramString)}`;

  // Generate signature
  const signingKey = `${encodeURIComponent(apiSecret)}&${encodeURIComponent(accessSecret)}`;
  return createHmac('sha1', signingKey).update(signatureBase).digest('base64');
}

function buildOAuth1aHeader(
  oauthParams: Record<string, string>,
  signature: string,
): string {
  const params: Record<string, string> = { ...oauthParams, oauth_signature: signature };
  const headerParts = Object.keys(params)
    .sort()
    .map((key) => `${encodeURIComponent(key)}="${encodeURIComponent(params[key])}"`);

  return `OAuth ${headerParts.join(', ')}`;
}

async function tryRefreshOAuth2Token(): Promise<boolean> {
  try {
    const db = getPrisma();
    const tokenRecord = await db.authToken.findUnique({ where: { id: 'twitter' } });

    if (!tokenRecord?.refreshToken) return false;

    const env = getEnv();
    if (!env.OAUTH_CLIENT_ID) return false;

    const newTokens = await refreshAccessToken(
      tokenRecord.refreshToken,
      env.OAUTH_CLIENT_ID,
      env.OAUTH_CLIENT_SECRET,
    );

    await db.authToken.update({
      where: { id: 'twitter' },
      data: {
        accessToken: newTokens.accessToken,
        refreshToken: newTokens.refreshToken,
        expiresAt: new Date(Date.now() + newTokens.expiresIn * 1000),
        updatedAt: new Date(),
      },
    });

    // Update the client's auth header
    if (client) {
      client.defaults.headers.common['Authorization'] = `Bearer ${newTokens.accessToken}`;
    }

    logger.info('OAuth 2.0 token refreshed successfully');
    return true;
  } catch (error) {
    logger.error('Failed to refresh OAuth 2.0 token', { error: String(error) });
    return false;
  }
}

/**
 * Initialize Twitter client from stored OAuth 2.0 tokens (from DB).
 * Called after successful /auth flow.
 */
export async function initOAuth2ClientFromDB(): Promise<AxiosInstance | null> {
  const db = getPrisma();
  const tokenRecord = await db.authToken.findFirst({
    where: { provider: 'twitter', authMethod: 'oauth2' },
  });

  if (!tokenRecord) return null;

  // Check if token is expired
  if (tokenRecord.expiresAt && new Date(tokenRecord.expiresAt) < new Date()) {
    logger.info('OAuth 2.0 token expired, attempting refresh');
    const env = getEnv();
    if (tokenRecord.refreshToken && env.OAUTH_CLIENT_ID) {
      try {
        const newTokens = await refreshAccessToken(
          tokenRecord.refreshToken,
          env.OAUTH_CLIENT_ID,
          env.OAUTH_CLIENT_SECRET,
        );

        await db.authToken.update({
          where: { id: tokenRecord.id },
          data: {
            accessToken: newTokens.accessToken,
            refreshToken: newTokens.refreshToken || tokenRecord.refreshToken,
            expiresAt: new Date(Date.now() + newTokens.expiresIn * 1000),
            updatedAt: new Date(),
          },
        });

        tokenRecord.accessToken = newTokens.accessToken;
      } catch {
        logger.error('Token refresh failed. Run /auth to re-authorize.');
        return null;
      }
    }
  }

  currentAuthMethod = 'oauth2';
  logger.info('Using OAuth 2.0 authentication (from stored token)');

  client = axios.create({
    baseURL: 'https://api.x.com/2',
    headers: {
      Authorization: `Bearer ${tokenRecord.accessToken}`,
      'Content-Type': 'application/json',
    },
    timeout: 30000,
  });

  client.interceptors.response.use(
    (response) => response,
    async (error) => {
      if (error.response?.status === 429) {
        const resetTime = error.response.headers['x-rate-limit-reset'];
        const resetDate = resetTime
          ? new Date(parseInt(resetTime) * 1000)
          : new Date(Date.now() + 15 * 60 * 1000);
        throw new Error(`X API rate limit exceeded. Resets at ${resetDate.toISOString()}`);
      }
      if (error.response?.status === 401) {
        const refreshed = await tryRefreshOAuth2Token();
        if (refreshed) return axios.request(error.config);
        throw new Error('X API authentication failed. Run /auth to re-authorize.');
      }
      throw error;
    },
  );

  return client;
}

/**
 * Reset the cached client (e.g., after re-authentication)
 */
export function resetClient(): void {
  client = null;
  currentAuthMethod = 'none';
}
