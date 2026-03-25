import { getPrisma, type AuthToken } from '@poxter/db';

export async function readAuthToken(): Promise<AuthToken | null> {
  const db = getPrisma();
  return db.authToken.findUnique({ where: { id: 'twitter' } });
}

export async function storeAuthToken(data: {
  accessToken: string;
  refreshToken?: string | null;
  scope?: string | null;
  expiresAt?: Date | null;
  username?: string | null;
}): Promise<AuthToken> {
  const db = getPrisma();
  return db.authToken.upsert({
    where: { id: 'twitter' },
    create: {
      id: 'twitter',
      provider: 'twitter',
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      scope: data.scope,
      expiresAt: data.expiresAt,
      username: data.username,
    },
    update: {
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
      scope: data.scope,
      expiresAt: data.expiresAt,
      username: data.username,
      updatedAt: new Date(),
    },
  });
}

export async function clearAuthToken(): Promise<void> {
  const db = getPrisma();
  await db.authToken.deleteMany({ where: { id: 'twitter' } });
}
