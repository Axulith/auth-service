import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from 'src/config';

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

@Injectable()
export class CacheService {
  private readonly logger = new Logger(CacheService.name);
  private cache = new Map<string, CacheEntry<unknown>>();
  private readonly defaultTtl: number;

  constructor(private readonly config: ConfigService<Env, true>) {
    this.defaultTtl = (this.config.get('CACHE_TTL_SECONDS') || 3600) * 1000;

    // Set up periodic cleanup every 5 minutes
    setInterval(() => this.cleanupExpired(), 5 * 60 * 1000);
    this.logger.log('Memory cache initialized with auto-cleanup');
  }

  get<T>(key: string): T | undefined {
    try {
      const entry = this.cache.get(key);
      if (!entry) {
        return undefined;
      }

      if (Date.now() > entry.expiresAt) {
        this.cache.delete(key);
        return undefined;
      }

      return entry.value as T;
    } catch (error) {
      this.logger.error(`Cache get error for key: ${key}`, error);
      return undefined;
    }
  }

  set<T>(key: string, value: T, ttl?: number): void {
    try {
      const customTtl = ttl || this.defaultTtl;
      const expiresAt = Date.now() + customTtl;
      this.cache.set(key, { value, expiresAt });
    } catch (error) {
      this.logger.error(`Cache set error for key: ${key}`, error);
    }
  }

  del(key: string): void {
    try {
      this.cache.delete(key);
    } catch (error) {
      this.logger.error(`Cache delete error for key: ${key}`, error);
    }
  }

  clear(): void {
    try {
      this.cache.clear();
      this.logger.log('Cache cleared');
    } catch (error) {
      this.logger.error('Cache clear error', error);
    }
  }

  mget<T>(keys: string[]): (T | undefined)[] {
    try {
      return keys.map((key) => this.get<T>(key));
    } catch (error) {
      this.logger.error(`Cache mget error for keys: ${keys.join(', ')}`, error);
      return keys.map(() => undefined);
    }
  }

  mset(entries: Array<{ key: string; value: unknown; ttl?: number }>): void {
    try {
      for (const { key, value, ttl } of entries) {
        this.set(key, value, ttl);
      }
    } catch (error) {
      this.logger.error('Cache mset error', error);
    }
  }

  generateKey(prefix: string, ...parts: string[]): string {
    return [prefix, ...parts].join(':');
  }

  // Cleanup expired entries periodically
  private cleanupExpired(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now > entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }

  // Cache keys for different entities
  static readonly KEYS = {
    ACCESS_TOKEN: (token: string) => `access_token:${token}`,
    REFRESH_TOKEN: (token: string) => `refresh_token:${token}`,
    SESSION: (sessionId: string) => `session:${sessionId}`,
    USER_SESSIONS: (userId: string) => `user_sessions:${userId}`,
    IDENTITY: (identityId: string) => `identity:${identityId}`,
    IDENTITY_BY_EMAIL: (email: string) => `identity_email:${email}`,
    IDENTITY_BY_USER_ID: (userId: string) => `identity_user:${userId}`,
  };
}
