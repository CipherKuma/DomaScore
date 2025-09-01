import { Request, Response, NextFunction } from 'express';
import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible';
import { AuthenticatedRequest } from './auth';

interface RateLimitConfig {
  points: number; // Number of requests
  duration: number; // Per duration in seconds
  blockDuration?: number; // Block duration in seconds
}

const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  general: { points: 100, duration: 60 }, // 100 requests per minute
  valuations: { points: 50, duration: 60 }, // 50 valuations per minute
  batch: { points: 10, duration: 60 }, // 10 batch requests per minute
  heavy: { points: 20, duration: 60 }, // 20 heavy operations per minute
};

class RateLimitService {
  private limiters: Map<string, RateLimiterMemory> = new Map();
  private redisLimiters: Map<string, RateLimiterRedis> = new Map();
  private useRedis: boolean = false;

  constructor() {
    this.initializeLimiters();
  }

  private initializeLimiters(): void {
    // Initialize memory-based rate limiters for now
    // TODO: Switch to Redis when Redis service is available
    Object.entries(DEFAULT_RATE_LIMITS).forEach(([key, config]) => {
      const limiter = new RateLimiterMemory({
        points: config.points,
        duration: config.duration,
        blockDuration: config.blockDuration || config.duration,
      });
      this.limiters.set(key, limiter);
    });

    console.log('🚦 Rate limiters initialized:', Array.from(this.limiters.keys()));
  }

  public async checkRateLimit(
    key: string,
    identifier: string,
    limiterType: string = 'general'
  ): Promise<{ allowed: boolean; totalHits: number; resetTime: number; remainingPoints?: number }> {
    const limiter = this.limiters.get(limiterType);

    if (!limiter) {
      console.warn(`Rate limiter '${limiterType}' not found, using default`);
      const defaultLimiter = this.limiters.get('general')!;

      try {
        const result = await defaultLimiter.consume(identifier);
        return {
          allowed: true,
          totalHits: result.totalHits,
          resetTime: new Date(Date.now() + result.msBeforeNext).getTime(),
          remainingPoints: result.remainingPoints,
        };
      } catch (rejRes: any) {
        return {
          allowed: false,
          totalHits: rejRes.totalHits,
          resetTime: new Date(Date.now() + rejRes.msBeforeNext).getTime(),
        };
      }
    }

    try {
      const result = await limiter.consume(identifier);
      return {
        allowed: true,
        totalHits: result.totalHits,
        resetTime: new Date(Date.now() + result.msBeforeNext).getTime(),
        remainingPoints: result.remainingPoints,
      };
    } catch (rejRes: any) {
      return {
        allowed: false,
        totalHits: rejRes.totalHits,
        resetTime: new Date(Date.now() + rejRes.msBeforeNext).getTime(),
      };
    }
  }

  public getRateLimitInfo(limiterType: string = 'general'): RateLimitConfig | null {
    return DEFAULT_RATE_LIMITS[limiterType] || null;
  }
}

const rateLimitService = new RateLimitService();

export const createRateLimiter = (limiterType: string = 'general') => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    // Skip rate limiting for health checks
    if (req.path === '/health') {
      return next();
    }

    // Use API key or IP address as identifier
    const identifier = req.apiKey || req.ip || 'anonymous';

    try {
      const result = await rateLimitService.checkRateLimit(
        req.path,
        identifier,
        limiterType
      );

      // Add rate limit headers with safe defaults
      const limitInfo = rateLimitService.getRateLimitInfo(limiterType);
      res.set({
        'X-RateLimit-Limit': (limitInfo?.points || 100).toString(),
        'X-RateLimit-Remaining': (result.remainingPoints || 0).toString(),
        'X-RateLimit-Reset': Math.ceil((result.resetTime || Date.now() + 60000) / 1000).toString(),
        'X-RateLimit-Used': (result.totalHits || 0).toString(),
      });

      if (!result.allowed) {
        const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000);
        res.set('Retry-After', retryAfter.toString());

        return res.status(429).json({
          error: 'Rate limit exceeded',
          message: `Too many requests. You have exceeded the rate limit of ${limitInfo?.points || 100} requests per ${limitInfo?.duration || 60} seconds.`,
          code: 'RATE_LIMIT_EXCEEDED',
          limit: limitInfo?.points || 100,
          windowSeconds: limitInfo?.duration || 60,
          retryAfter,
          resetTime: result.resetTime,
          timestamp: new Date().toISOString(),
        });
      }

      next();
    } catch (error) {
      console.error('Rate limiting error:', error);
      // If rate limiting fails, allow the request through but log the error
      next();
    }
  };
};

// Pre-configured rate limiters for different endpoint types
export const rateLimiters = {
  general: createRateLimiter('general'),
  valuations: createRateLimiter('valuations'),
  batch: createRateLimiter('batch'),
  heavy: createRateLimiter('heavy'),
};

// Utility function to get rate limit status for a client
export const getRateLimitStatus = async (identifier: string, limiterType: string = 'general') => {
  return rateLimitService.checkRateLimit('status-check', identifier, limiterType);
};

export default { createRateLimiter, rateLimiters, getRateLimitStatus };