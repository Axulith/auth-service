import { Injectable } from '@nestjs/common';
import {
  SessionStatus,
  type AuthIdentity,
  type Session as PrismaSession,
} from '@prisma/client';
import { platformUserRoleToJwtClaim } from 'src/common/utils';
import { AccessTokenService } from 'src/common/services/access-token.service';
import { SessionService } from 'src/common/services/session.service';
import { PrismaService } from 'src/database';
import { PlatformEventsPublisher } from 'src/platform-events';
import {
  type RefreshSessionResponse,
  type SessionView,
  type SignOutAllSessionsResponse,
  type SignOutResponse,
} from '../../../../grpc/generated/auth/v1/auth';

export interface ISessionsService {
  refreshSession(params: {
    refreshToken: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<RefreshSessionResponse>;

  signOut(sessionId: string, accessToken?: string): Promise<SignOutResponse>;

  signOutAllSessions(
    userId: string,
    accessToken?: string,
  ): Promise<SignOutAllSessionsResponse>;
}

@Injectable()
export class SessionsService implements ISessionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionService: SessionService,
    private readonly accessTokenService: AccessTokenService,
    private readonly platformEvents: PlatformEventsPublisher,
  ) {}

  async refreshSession(params: {
    refreshToken: string;
    userAgent?: string;
    ipAddress?: string;
  }): Promise<RefreshSessionResponse> {
    // Parse refresh token
    const parsedToken = this.sessionService.parseRefreshToken(
      params.refreshToken,
    );
    if (!parsedToken) {
      return {
        success: false,
        error: 'Invalid refresh token',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    // Find session
    const session = await this.prisma.session.findUnique({
      where: { id: parsedToken.sessionId },
    });

    if (!session || session.status !== SessionStatus.ACTIVE) {
      return {
        success: false,
        error: 'Session not found or expired',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    // Verify refresh token
    const isValidToken = await this.sessionService.verifyRefreshToken(
      parsedToken.secret,
      session.refreshTokenHash,
    );

    if (!isValidToken) {
      return {
        success: false,
        error: 'Invalid refresh token',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    // Get identity
    const identity = await this.prisma.authIdentity.findUnique({
      where: { id: session.authIdentityId },
    });

    if (!identity) {
      return {
        success: false,
        error: 'Identity not found',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    const newRefresh = await this.sessionService.rotateRefreshToken(session.id);
    const accessToken = await this.accessTokenService.signAccessToken({
      userId: identity.userId,
      email: identity.email ?? undefined,
      sessionId: session.id,
      frontendAppCategory: session.frontendAppCategory ?? undefined,
      roles: [platformUserRoleToJwtClaim(identity.role)],
    });

    this.platformEvents.publishPrivate({
      eventType: 'auth.session.refreshed',
      level: 'info',
      title: 'Session refreshed',
      description: 'Access and refresh tokens were rotated for an active session.',
      payload: { userId: identity.userId, sessionId: session.id },
    });
    this.platformEvents.publishPublic({
      recipientSubject: identity.userId,
      eventType: 'auth.session.refreshed',
      level: 'info',
      title: 'Session refreshed',
      description: 'Your session tokens were refreshed successfully.',
      payload: { sessionId: session.id },
    });

    return {
      success: true,
      error: '',
      accessToken,
      refreshToken: newRefresh,
      identity: this.toIdentityView(identity),
      session: this.toSessionView(session),
    };
  }

  async signOut(
    sessionId: string,
    accessToken?: string,
  ): Promise<SignOutResponse> {
    const session = await this.prisma.session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      return { success: false };
    }

    await this.prisma.session.update({
      where: { id: sessionId },
      data: {
        status: SessionStatus.REVOKED,
        revokedAt: new Date(),
        revokeReason: 'user_sign_out',
      },
    });

    const trimmed = accessToken?.trim();
    if (trimmed) {
      await this.accessTokenService.invalidateToken(trimmed);
    }

    const identity = await this.prisma.authIdentity.findUnique({
      where: { id: session.authIdentityId },
      select: { userId: true },
    });
    if (identity) {
      this.platformEvents.publishPrivate({
        eventType: 'auth.session.revoked',
        level: 'warning',
        title: 'Session revoked',
        description: 'A user session was explicitly signed out and revoked.',
        payload: {
          userId: identity.userId,
          sessionId: session.id,
          reason: 'user_sign_out',
        },
      });
      this.platformEvents.publishPublic({
        recipientSubject: identity.userId,
        eventType: 'auth.session.revoked',
        level: 'warning',
        title: 'Session ended',
        description: 'Your session was closed after sign out.',
        payload: { sessionId: session.id, reason: 'user_sign_out' },
      });
    }

    return { success: true };
  }

  async signOutAllSessions(
    userId: string,
    accessToken?: string,
  ): Promise<SignOutAllSessionsResponse> {
    // First get the identity
    const identity = await this.prisma.authIdentity.findUnique({
      where: { userId },
    });

    if (!identity) {
      return { success: false, revokedCount: 0 };
    }

    // Revoke all sessions for this identity
    const result = await this.prisma.session.updateMany({
      where: {
        authIdentityId: identity.id,
        status: SessionStatus.ACTIVE,
      },
      data: {
        status: SessionStatus.REVOKED,
        revokedAt: new Date(),
        revokeReason: 'sign_out_all',
      },
    });

    const trimmed = accessToken?.trim();
    if (trimmed) {
      await this.accessTokenService.invalidateToken(trimmed);
    }

    this.platformEvents.publishPrivate({
      eventType: 'auth.sessions.revoked_all',
      level: 'warning',
      title: 'All sessions revoked',
      description: 'All active sessions for a user were revoked.',
      payload: { userId, revokedCount: result.count },
    });
    this.platformEvents.publishPublic({
      recipientSubject: userId,
      eventType: 'auth.sessions.revoked_all',
      level: 'warning',
      title: 'All sessions closed',
      description: 'All your active sessions were signed out.',
      payload: { revokedCount: result.count },
    });

    return { success: true, revokedCount: result.count };
  }

  private toIdentityView(identity: AuthIdentity) {
    return {
      id: identity.id,
      userId: identity.userId,
      email: identity.email ?? '',
      emailVerified: identity.emailVerified,
      status: identity.status,
      lockedUntil: identity.lockedUntil?.toISOString() ?? '',
      lastLoginAt: identity.lastLoginAt?.toISOString() ?? '',
      passwordChangedAt: identity.passwordChangedAt?.toISOString() ?? '',
      createdAt: identity.createdAt.toISOString(),
      updatedAt: identity.updatedAt.toISOString(),
    };
  }

  private toSessionView(session: PrismaSession): SessionView {
    return {
      id: session.id,
      status: session.status,
      deviceId: session.deviceId ?? '',
      userAgent: session.userAgent ?? '',
      ipAddress: session.ipAddress ?? '',
      startedAt: session.startedAt.toISOString(),
      lastSeenAt: session.lastSeenAt?.toISOString() ?? '',
      expiresAt: session.expiresAt.toISOString(),
      revokedAt: session.revokedAt?.toISOString() ?? '',
      revokeReason: session.revokeReason ?? '',
    };
  }
}
