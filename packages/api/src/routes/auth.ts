import { Router } from 'express';
import { getPrisma } from '@poxter/db';
import {
  exchangeCodeForToken,
  fetchUserInfo,
  getAuthStatus,
  getCurrentUser,
  resetClient,
} from '@poxter/twitter';
import { getEnv, getLogger } from '@poxter/core';

const router = Router();
const logger = getLogger();

// Store pending PKCE verifiers (in-memory, per auth session)
const pendingAuth = new Map<string, { verifier: string; state: string; createdAt: number }>();

/**
 * GET /auth/start — Returns the authorization URL for the user to visit.
 * Called by the TUI /auth command or CLI.
 */
router.get('/start', (req, res) => {
  const env = getEnv();

  if (!env.OAUTH_CLIENT_ID) {
    return res.status(400).json({
      success: false,
      error: 'OAUTH_CLIENT_ID not set. Add your X OAuth Client ID to .env',
    });
  }

  // Dynamic import to avoid circular deps
  import('@poxter/twitter').then(({ generatePKCE, generateState, buildAuthUrl }) => {
    const pkce = generatePKCE();
    const state = generateState();
    const sessionId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    pendingAuth.set(sessionId, {
      verifier: pkce.verifier,
      state,
      createdAt: Date.now(),
    });

    // Clean up old sessions (older than 10 minutes)
    const cutoff = Date.now() - 10 * 60 * 1000;
    for (const [key, val] of pendingAuth) {
      if (val.createdAt < cutoff) pendingAuth.delete(key);
    }

    const authUrl = buildAuthUrl(
      env.OAUTH_CLIENT_ID!,
      env.OAUTH_CALLBACK_URL,
      pkce.challenge,
      state,
    );

    res.json({
      success: true,
      data: {
        authUrl,
        sessionId,
        redirectUri: env.OAUTH_CALLBACK_URL,
      },
    });
  });
});

/**
 * GET /auth/callback — Receives the OAuth redirect from X.
 * Exchanges the code for tokens and stores them in DB.
 */
router.get('/callback', async (req, res) => {
  const { code, state, error: oauthError } = req.query;

  if (oauthError) {
    logger.error('OAuth error from X', { error: oauthError });
    return res.status(400).send(`
      <html><body style="font-family:system-ui;background:#1a1a2e;color:#eee;display:flex;justify-content:center;align-items:center;height:100vh">
        <div style="text-align:center">
          <h2>Authorization Failed</h2>
          <p>${oauthError}</p>
          <p>You can close this window and try again.</p>
        </div>
      </body></html>
    `);
  }

  if (!code || !state) {
    return res.status(400).send('Missing code or state parameter');
  }

  // Find matching session
  let matchedSession: { verifier: string; state: string } | null = null;
  let matchedKey: string | null = null;

  for (const [key, session] of pendingAuth) {
    if (session.state === state) {
      matchedSession = session;
      matchedKey = key;
      break;
    }
  }

  if (!matchedSession) {
    return res.status(400).send(`
      <html><body style="font-family:system-ui;background:#1a1a2e;color:#eee;display:flex;justify-content:center;align-items:center;height:100vh">
        <div style="text-align:center">
          <h2>Session Expired</h2>
          <p>Auth session not found. Please try again with /auth in Poxter.</p>
        </div>
      </body></html>
    `);
  }

  try {
    const env = getEnv();

    const tokens = await exchangeCodeForToken(
      code as string,
      env.OAUTH_CLIENT_ID!,
      env.OAUTH_CLIENT_SECRET,
      env.OAUTH_CALLBACK_URL,
      matchedSession.verifier,
    );

    // Fetch user info
    let userInfo: { id: string; username: string } | null = null;
    try {
      userInfo = await fetchUserInfo(tokens.accessToken);
    } catch {
      logger.warn('Could not fetch user info after token exchange');
    }

    // Store tokens in DB
    const db = getPrisma();
    await db.authToken.upsert({
      where: { id: 'twitter' },
      create: {
        id: 'twitter',
        provider: 'twitter',
        authMethod: 'oauth2',
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: new Date(Date.now() + tokens.expiresIn * 1000),
        scope: tokens.scope,
        userId: userInfo?.id,
        username: userInfo?.username,
      },
      update: {
        authMethod: 'oauth2',
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken || undefined,
        expiresAt: new Date(Date.now() + tokens.expiresIn * 1000),
        scope: tokens.scope,
        userId: userInfo?.id,
        username: userInfo?.username,
        updatedAt: new Date(),
      },
    });

    // Reset cached client so next API call uses new tokens
    resetClient();

    // Clean up session
    if (matchedKey) pendingAuth.delete(matchedKey);

    logger.info('OAuth 2.0 authentication successful', {
      username: userInfo?.username,
      expiresAt: new Date(Date.now() + tokens.expiresIn * 1000).toISOString(),
    });

    res.send(`
      <html><body style="font-family:system-ui;background:#1a1a2e;color:#eee;display:flex;justify-content:center;align-items:center;height:100vh">
        <div style="text-align:center">
          <h2 style="color:#00d4aa">Authenticated Successfully</h2>
          <p>Signed in as <strong>@${userInfo?.username || 'unknown'}</strong></p>
          <p>You can close this window and return to Poxter.</p>
        </div>
      </body></html>
    `);
  } catch (error) {
    logger.error('Token exchange failed', { error: String(error) });
    res.status(500).send(`
      <html><body style="font-family:system-ui;background:#1a1a2e;color:#eee;display:flex;justify-content:center;align-items:center;height:100vh">
        <div style="text-align:center">
          <h2 style="color:#ff6b6b">Token Exchange Failed</h2>
          <p>${error instanceof Error ? error.message : String(error)}</p>
          <p>Try again with /auth in Poxter.</p>
        </div>
      </body></html>
    `);
  }
});

/**
 * GET /auth/status — Check current auth status
 */
router.get('/status', async (_req, res) => {
  try {
    const status = await getAuthStatus();
    res.json({ success: true, data: status });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

/**
 * POST /auth/revoke — Remove stored tokens
 */
router.post('/revoke', async (_req, res) => {
  try {
    const db = getPrisma();
    await db.authToken.deleteMany({ where: { provider: 'twitter' } });
    resetClient();
    res.json({ success: true, message: 'Tokens revoked' });
  } catch (error) {
    res.status(500).json({ success: false, error: String(error) });
  }
});

export default router;
export { pendingAuth };
