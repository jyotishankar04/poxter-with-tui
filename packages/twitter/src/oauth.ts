import { createHash, randomBytes } from 'crypto';
import axios from 'axios';
import { getLogger, getEnv } from '@poxter/core';

const logger = getLogger();

const X_AUTH_URL = 'https://x.com/i/oauth2/authorize';
const X_TOKEN_URL = 'https://api.x.com/2/oauth2/token';

const REQUIRED_SCOPES = [
  'tweet.read',
  'tweet.write',
  'users.read',
  'offline.access',
];

export interface PKCEPair {
  verifier: string;
  challenge: string;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken: string | null;
  expiresIn: number;
  scope: string;
  tokenType: string;
}

export function generatePKCE(): PKCEPair {
  const verifier = randomBytes(32)
    .toString('base64url')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 128);

  const challenge = createHash('sha256')
    .update(verifier)
    .digest('base64url');

  return { verifier, challenge };
}

export function generateState(): string {
  return randomBytes(32).toString('base64url');
}

export function buildAuthUrl(
  clientId: string,
  redirectUri: string,
  challenge: string,
  state: string,
): string {
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: REQUIRED_SCOPES.join(' '),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  return `${X_AUTH_URL}?${params.toString()}`;
}

export async function exchangeCodeForToken(
  code: string,
  clientId: string,
  clientSecret: string | undefined,
  redirectUri: string,
  verifier: string,
): Promise<TokenResponse> {
  logger.info('Exchanging authorization code for tokens');

  const params = new URLSearchParams({
    code,
    grant_type: 'authorization_code',
    client_id: clientId,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
  };

  // If we have a client secret, use basic auth (confidential client)
  if (clientSecret) {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    headers['Authorization'] = `Basic ${credentials}`;
  }

  try {
    const response = await axios.post(X_TOKEN_URL, params.toString(), {
      headers,
      timeout: 15000,
    });

    const data = response.data;

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || null,
      expiresIn: data.expires_in || 7200,
      scope: data.scope || '',
      tokenType: data.token_type || 'bearer',
    };
  } catch (error) {
    const errData = (error as any).response?.data;
    logger.error('Token exchange failed', { error: errData || String(error) });
    throw new Error(
      `Failed to exchange code for token: ${errData?.error_description || errData?.error || String(error)}`,
    );
  }
}

export async function refreshAccessToken(
  refreshToken: string,
  clientId: string,
  clientSecret: string | undefined,
): Promise<TokenResponse> {
  logger.info('Refreshing access token');

  const params = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
  };

  if (clientSecret) {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    headers['Authorization'] = `Basic ${credentials}`;
  }

  try {
    const response = await axios.post(X_TOKEN_URL, params.toString(), {
      headers,
      timeout: 15000,
    });

    const data = response.data;

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token || refreshToken,
      expiresIn: data.expires_in || 7200,
      scope: data.scope || '',
      tokenType: data.token_type || 'bearer',
    };
  } catch (error) {
    const errData = (error as any).response?.data;
    logger.error('Token refresh failed', { error: errData || String(error) });
    throw new Error(
      `Failed to refresh token: ${errData?.error_description || errData?.error || String(error)}`,
    );
  }
}

export async function fetchUserInfo(accessToken: string): Promise<{ id: string; username: string }> {
  const response = await axios.get('https://api.x.com/2/users/me', {
    headers: { Authorization: `Bearer ${accessToken}` },
    timeout: 10000,
  });

  return {
    id: response.data.data.id,
    username: response.data.data.username,
  };
}
