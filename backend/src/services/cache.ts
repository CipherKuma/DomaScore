import Redis from 'ioredis';
import NodeCache from 'node-cache';

// Cache configuration interface
interface CacheConfig {
  defaultTTL: number; // seconds
  maxKeys: number;
  useRedis: boolean;
  redisUrl?: string;
}

// Cache key prefixes for different data types
export enum CachePrefix {
  DOMAIN_FEATURES = 'features:',
  DOMAIN_VALUATION = 'valuation:',
  DOMAIN_RARITY = 'rarity:',
  API_RESPONSE = 'api:',
  ML_PREDICTION = 'ml:',
  MARKET_DATA = 'market:',
  TRENDS = 'trends:',
  STATS = 'stats:',
}

// Cache entry metadata
interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
  ttl: number;
  version: string;
}

// Cache performance metrics
interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
  totalKeys: number;
  hitRate: number;
}

// Cache service interface
interface ICacheService {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttl?: number): Promise<boolean>;
  delete(key: string): Promise<boolean>;
  clear(prefix?: string): Promise<number>;
  exists(key: string): Promise<boolean>;
  ttl(key: string): Promise<number>;
  getMetrics(): Promise<CacheMetrics>;
  healthCheck(): Promise<{ status: string; connected: boolean }>;
}

class RedisCacheService implements ICacheService {
  private client: Redis;
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    errors: 0,
    totalKeys: 0,
    hitRate: 0,
  };

  constructor(redisUrl: string) {
    this.client = new Redis(redisUrl, {
      retryDelayOnFailover: 100,
      enableReadyCheck: false,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });

    this.client.on('connect', () => {
      console.log('✅ Redis connected successfully');
    });

    this.client.on('error', (error) => {
      console.error('❌ Redis connection error:', error);
      this.metrics.errors++;
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const result = await this.client.get(key);
      if (result) {
        this.metrics.hits++;
        const entry: CacheEntry<T> = JSON.parse(result);

        // Check if entry has expired
        if (Date.now() - entry.timestamp > entry.ttl * 1000) {
          await this.delete(key);
          this.metrics.misses++;
          return null;
        }

        return entry.data;
      }
      this.metrics.misses++;
      return null;
    } catch (error) {
      console.error('Cache get error:', error);
      this.metrics.errors++;
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl: number = 300): Promise<boolean> {
    try {
      const entry: CacheEntry<T> = {
        data: value,
        timestamp: Date.now(),
        ttl,
        version: '1.0.0',
      };

      const result = await this.client.setex(key, ttl, JSON.stringify(entry));
      this.metrics.sets++;
      return result === 'OK';
    } catch (error) {
      console.error('Cache set error:', error);
      this.metrics.errors++;
      return false;
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const result = await this.client.del(key);
      this.metrics.deletes++;
      return result > 0;
    } catch (error) {
      console.error('Cache delete error:', error);
      this.metrics.errors++;
      return false;
    }
  }

  async clear(prefix?: string): Promise<number> {
    try {
      if (prefix) {
        const keys = await this.client.keys(`${prefix}*`);
        if (keys.length > 0) {
          const result = await this.client.del(...keys);
          this.metrics.deletes += result;
          return result;
        }
        return 0;
      } else {
        await this.client.flushall();
        return -1; // Indicates full clear
      }
    } catch (error) {
      console.error('Cache clear error:', error);
      this.metrics.errors++;
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      console.error('Cache exists error:', error);
      this.metrics.errors++;
      return false;
    }
  }

  async ttl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      console.error('Cache TTL error:', error);
      this.metrics.errors++;
      return -1;
    }
  }

  async getMetrics(): Promise<CacheMetrics> {
    try {
      const info = await this.client.info('keyspace');
      const keyMatch = info.match(/keys=(\d+)/);
      this.metrics.totalKeys = keyMatch ? parseInt(keyMatch[1]) : 0;

      const total = this.metrics.hits + this.metrics.misses;
      this.metrics.hitRate = total > 0 ? this.metrics.hits / total : 0;

      return { ...this.metrics };
    } catch (error) {
      console.error('Cache metrics error:', error);
      return { ...this.metrics };
    }
  }

  async healthCheck(): Promise<{ status: string; connected: boolean }> {
    try {
      const pong = await this.client.ping();
      return {
        status: pong === 'PONG' ? 'healthy' : 'unhealthy',
        connected: pong === 'PONG',
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connected: false,
      };
    }
  }

  async disconnect(): Promise<void> {
    await this.client.quit();
  }
}

class MemoryCacheService implements ICacheService {
  private cache: NodeCache;
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    errors: 0,
    totalKeys: 0,
    hitRate: 0,
  };

  constructor(config: { ttl: number; maxKeys: number }) {
    this.cache = new NodeCache({
      stdTTL: config.ttl,
      maxKeys: config.maxKeys,
      useClones: false,
    });

    this.cache.on('set', () => this.metrics.sets++);
    this.cache.on('del', () => this.metrics.deletes++);
    this.cache.on('expired', () => this.metrics.deletes++);
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = this.cache.get<T>(key);
      if (value !== undefined) {
        this.metrics.hits++;
        return value;
      }
      this.metrics.misses++;
      return null;
    } catch (error) {
      this.metrics.errors++;
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl?: number): Promise<boolean> {
    try {
      const success = this.cache.set(key, value, ttl || 0);
      if (!success) this.metrics.errors++;
      return success;
    } catch (error) {
      this.metrics.errors++;
      return false;
    }
  }

  async delete(key: string): Promise<boolean> {
    try {
      const result = this.cache.del(key);
      return result > 0;
    } catch (error) {
      this.metrics.errors++;
      return false;
    }
  }

  async clear(prefix?: string): Promise<number> {
    try {
      if (prefix) {
        const keys = this.cache.keys().filter(key => key.startsWith(prefix));
        const result = this.cache.del(keys);
        return result;
      } else {
        this.cache.flushAll();
        return -1;
      }
    } catch (error) {
      this.metrics.errors++;
      return 0;
    }
  }

  async exists(key: string): Promise<boolean> {
    return this.cache.has(key);
  }

  async ttl(key: string): Promise<number> {
    return this.cache.getTtl(key) || -1;
  }

  async getMetrics(): Promise<CacheMetrics> {
    this.metrics.totalKeys = this.cache.keys().length;
    const total = this.metrics.hits + this.metrics.misses;
    this.metrics.hitRate = total > 0 ? this.metrics.hits / total : 0;
    return { ...this.metrics };
  }

  async healthCheck(): Promise<{ status: string; connected: boolean }> {
    return {
      status: 'healthy',
      connected: true,
    };
  }
}

// Cache service factory
class CacheServiceFactory {
  private static instance: ICacheService;

  public static getInstance(config?: CacheConfig): ICacheService {
    if (!CacheServiceFactory.instance) {
      const defaultConfig: CacheConfig = {
        defaultTTL: 300, // 5 minutes
        maxKeys: 10000,
        useRedis: process.env.REDIS_URL ? true : false,
        redisUrl: process.env.REDIS_URL,
      };

      const finalConfig = { ...defaultConfig, ...config };

      if (finalConfig.useRedis && finalConfig.redisUrl) {
        console.log('🚀 Initializing Redis cache service');
        CacheServiceFactory.instance = new RedisCacheService(finalConfig.redisUrl);
      } else {
        console.log('🚀 Initializing memory cache service');
        CacheServiceFactory.instance = new MemoryCacheService({
          ttl: finalConfig.defaultTTL,
          maxKeys: finalConfig.maxKeys,
        });
      }
    }

    return CacheServiceFactory.instance;
  }
}

// Utility functions for cache key generation
export const cacheKeyUtils = {
  domainFeatures: (domain: string) => `${CachePrefix.DOMAIN_FEATURES}${domain}`,
  domainValuation: (domain: string) => `${CachePrefix.DOMAIN_VALUATION}${domain}`,
  domainRarity: (domain: string) => `${CachePrefix.DOMAIN_RARITY}${domain}`,
  apiResponse: (endpoint: string, params: string) => `${CachePrefix.API_RESPONSE}${endpoint}:${params}`,
  mlPrediction: (model: string, domain: string) => `${CachePrefix.ML_PREDICTION}${model}:${domain}`,
  marketData: (timeframe: string) => `${CachePrefix.MARKET_DATA}${timeframe}`,
  trends: (category: string, timeframe: string) => `${CachePrefix.TRENDS}${category}:${timeframe}`,
  stats: (type: string) => `${CachePrefix.STATS}${type}`,
};

// Cache decorator for automatic caching
export function cached(
  keyGenerator: (...args: any[]) => string,
  ttl: number = 300
) {
  return function (target: any, propertyName: string, descriptor: PropertyDescriptor) {
    const method = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const cache = CacheServiceFactory.getInstance();
      const key = keyGenerator(...args);

      // Try to get from cache first
      const cached = await cache.get(key);
      if (cached !== null) {
        return cached;
      }

      // Execute original method
      const result = await method.apply(this, args);

      // Store in cache
      await cache.set(key, result, ttl);

      return result;
    };
  };
}

// Default cache instance
export const cacheService = CacheServiceFactory.getInstance();

export default {
  CacheServiceFactory,
  cacheService,
  cacheKeyUtils,
  cached,
  CachePrefix,
};