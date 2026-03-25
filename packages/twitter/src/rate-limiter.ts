import { getLogger, type TwitterSearchResult, type TrendResult } from '@poxter/core';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

export class RateLimiter {
  private limits = new Map<string, RateLimitEntry>();
  private logger = getLogger();

  check(endpoint: string, limit: number, windowMs: number): boolean {
    const now = Date.now();
    const entry = this.limits.get(endpoint);

    if (!entry || now >= entry.resetAt) {
      this.limits.set(endpoint, { count: 1, resetAt: now + windowMs });
      return true;
    }

    if (entry.count >= limit) {
      this.logger.warn(`Rate limit reached for ${endpoint}`, {
        count: entry.count,
        limit,
        resetsIn: Math.round((entry.resetAt - now) / 1000) + 's',
      });
      return false;
    }

    entry.count++;
    return true;
  }

  getRemaining(endpoint: string, limit: number): number {
    const entry = this.limits.get(endpoint);
    if (!entry || Date.now() >= entry.resetAt) return limit;
    return Math.max(0, limit - entry.count);
  }

  getResetTime(endpoint: string): Date | null {
    const entry = this.limits.get(endpoint);
    if (!entry || Date.now() >= entry.resetAt) return null;
    return new Date(entry.resetAt);
  }
}
