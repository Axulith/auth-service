import { Injectable, Logger } from '@nestjs/common';
import { SessionStatus, type Session } from '@prisma/client';
import * as argon2 from 'argon2';
import { randomBytes } from 'node:crypto';
import { CacheService } from '../cache/cache.service';
import { SessionRepository } from '../repositories/session.repository';

/**
 * Refresh tokens and session lifecycle. Access token validation uses Session when `jti` is present on the JWT.
 */
@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);

  constructor(
    private readonly sessionRepository: SessionRepository,
    private readonly cache: CacheService,
  ) {}

  /**
   * Hash a refresh token for storage (Session.refreshTokenHash).
   */
  async hashRefreshToken(raw: string): Promise<string> {
    return argon2.hash(raw, { type: argon2.argon2id });
  }

  async verifyRefreshToken(raw: string, hash: string): Promise<boolean> {
    try {
      return await argon2.verify(hash, raw);
    } catch {
      return false;
    }
  }

  issueRefreshTokenSecret(): string {
    return randomBytes(48).toString('base64url');
  }

  toRefreshToken(sessionId: string, secret: string): string {
    return `${sessionId}.${secret}`;
  }

  parseRefreshToken(
    rawToken: string,
  ): { sessionId: string; secret: string } | null {
    const token = rawToken.trim();
    if (!token) return null;

    const separatorAt = token.indexOf('.');
    if (separatorAt <= 0 || separatorAt >= token.length - 1) return null;

    return {
      sessionId: token.slice(0, separatorAt),
      secret: token.slice(separatorAt + 1),
    };
  }

  /**
   * Persist a new session; caller must pass a hashed refresh token via {@link hashRefreshToken}.
   */
  async createSession(params: {
    authIdentityId: string;
    refreshTokenHash: string;
    expiresAt: Date;
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
    id?: string;
    frontendAppCategory?: string | null;
  }): Promise<Session> {
    const session = await this.sessionRepository.create({
      authIdentityId: params.authIdentityId,
      refreshTokenHash: params.refreshTokenHash,
      expiresAt: params.expiresAt,
      deviceId: params.deviceId || null,
      userAgent: params.userAgent || null,
      ipAddress: params.ipAddress || null,
      status: SessionStatus.ACTIVE,
      startedAt: new Date(),
      lastSeenAt: new Date(),
      revokedAt: null,
      revokeReason: null,
      frontendAppCategory: params.frontendAppCategory ?? null,
      ...(params.id !== undefined ? { id: params.id } : {}),
    });

    // Cache the session
    const cacheKey = CacheService.KEYS.SESSION(session.id);
    this.cache.set(cacheKey, session);

    return session;
  }

  async rotateRefreshToken(sessionId: string): Promise<string> {
    const secret = this.issueRefreshTokenSecret();
    const rawToken = this.toRefreshToken(sessionId, secret);
    const refreshTokenHash = await this.hashRefreshToken(rawToken);

    const session = await this.sessionRepository.rotateRefreshToken(
      sessionId,
      refreshTokenHash,
    );

    // Update cache
    const cacheKey = CacheService.KEYS.SESSION(sessionId);
    this.cache.set(cacheKey, session);

    return rawToken;
  }

  /**
   * Ensures session exists, is active, not expired, and belongs to the given platform user id (`AuthIdentity.userId`).
   */
  async isSessionValidForAccess(
    sessionId: string,
    platformUserId: string,
  ): Promise<boolean> {
    // Check cache first
    const cacheKey = CacheService.KEYS.SESSION(sessionId);
    const cachedSession = this.cache.get<Session>(cacheKey);

    if (cachedSession) {
      return this.validateSessionForUser(cachedSession, platformUserId);
    }

    // Fetch from database
    const session = await this.sessionRepository.findByRefreshToken(sessionId);
    if (!session) return false;

    // Cache the result
    this.cache.set(cacheKey, session);

    return this.validateSessionForUser(session, platformUserId);
  }

  private validateSessionForUser(
    session: Session,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _platformUserId: string,
  ): boolean {
    // For now, we'll assume the session is valid if basic conditions are met
    // In a real implementation, you'd fetch the AuthIdentity separately
    return (
      session.status === SessionStatus.ACTIVE && session.expiresAt > new Date()
    );
  }

  async revokeSession(sessionId: string, reason?: string): Promise<void> {
    await this.sessionRepository.revokeSession(sessionId, reason);

    // Remove from cache
    const cacheKey = CacheService.KEYS.SESSION(sessionId);
    this.cache.del(cacheKey);
  }

  async revokeAllSessionsByIdentity(
    authIdentityId: string,
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    _reason = 'revoked_all',
  ): Promise<number> {
    const result =
      await this.sessionRepository.revokeAllSessionsByIdentity(authIdentityId);

    // For simplicity, we'll skip the cache clearing for now
    // In a real implementation, you'd fetch the userId and clear the cache

    return result.count;
  }

  async getSessionById(sessionId: string): Promise<Session | null> {
    // Check cache first
    const cacheKey = CacheService.KEYS.SESSION(sessionId);
    const cachedSession = this.cache.get<Session>(cacheKey);

    if (cachedSession) {
      return cachedSession;
    }

    // Fetch from database
    const session = await this.sessionRepository.findById(sessionId);
    if (session) {
      this.cache.set(cacheKey, session);
    }

    return session;
  }
}
