import type { NextFunction, Request, Response } from 'express';

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  label: string;
}

/**
 * Lightweight sliding-window in-memory rate limiter (LensCode §5.7).
 * Protects LLM quota and API endpoints without external Redis dependencies.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const buckets = new Map<string, Bucket>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const authReq = req as Request & { user?: { uid?: string } };
    const key = authReq.user?.uid || req.ip || 'anonymous';
    const now = Date.now();

    // Opportunistic cleanup to keep memory bounded
    if (buckets.size > 1000) {
      for (const [k, b] of buckets.entries()) {
        if (b.resetAt <= now) buckets.delete(k);
      }
    }

    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (existing.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        success: false,
        message: `Rate limit exceeded for ${options.label}. Please wait ${retryAfterSec}s before retrying.`,
        data: null,
        error: {
          code: 'RATE_LIMITED',
          detail: `Exceeded ${options.maxRequests} requests per ${Math.round(options.windowMs / 1000)}s.`,
        },
        timestamp: new Date().toISOString(),
      });
      return;
    }

    existing.count += 1;
    next();
  };
}
