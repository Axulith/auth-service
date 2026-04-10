import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  AuthIdentityStatus,
  type AuthIdentity,
  SessionStatus,
  type Session,
} from '@prisma/client';
import type { Env } from 'src/config';
import { PrismaService } from 'src/database';
import { AccessTokenService, SessionService } from '../../common/services';
import {
  type AuthIdentityView,
  type GetAuthStatusResponse,
  type GetIdentityByEmailResponse,
  type GetIdentityByUserIdResponse,
  type SessionView,
  type ValidateAccessTokenResponse,
} from '../../grpc/generated/auth/v1/auth';

@Injectable()
export class AuthService {
  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly prisma: PrismaService,
    private readonly accessTokenService: AccessTokenService,
    private readonly sessionService: SessionService,
  ) {}

  getAuthStatus(): GetAuthStatusResponse {
    return {
      service: this.config.get('SERVICE_NAME', { infer: true }),
      version: this.config.get('SERVICE_VERSION', { infer: true }),
      status: 'ok',
    };
  }

  async validateAccessToken(params: {
    accessToken: string;
  }): Promise<ValidateAccessTokenResponse> {
    const context = await this.accessTokenService.verifyTokenString(
      params.accessToken,
    );
    if (!context) {
      return { valid: false, subject: '' };
    }

    const identity = await this.prisma.authIdentity.findUnique({
      where: { userId: context.userId },
    });

    if (!identity || identity.status !== AuthIdentityStatus.ACTIVE) {
      return { valid: false, subject: '' };
    }

    if (context.sessionId) {
      const session = await this.prisma.session.findFirst({
        where: {
          id: context.sessionId,
          authIdentityId: identity.id,
          status: SessionStatus.ACTIVE,
        },
      });

      if (!session || session.expiresAt.getTime() <= Date.now()) {
        return { valid: false, subject: '' };
      }
    }

    return {
      valid: true,
      subject: identity.userId,
    };
  }

  async getIdentityByUserId(params: {
    userId: string;
  }): Promise<GetIdentityByUserIdResponse> {
    const identity = await this.prisma.authIdentity.findUnique({
      where: { userId: params.userId },
    });

    if (!identity) {
      return { found: false, identity: undefined };
    }

    return {
      found: true,
      identity: this.toIdentityView(identity),
    };
  }

  async getIdentityByEmail(params: {
    email: string;
  }): Promise<GetIdentityByEmailResponse> {
    const email = params.email.trim().toLowerCase();
    const identity = await this.prisma.authIdentity.findUnique({
      where: { email },
    });

    if (!identity) {
      return { found: false, identity: undefined };
    }

    return {
      found: true,
      identity: this.toIdentityView(identity),
    };
  }

  private toIdentityView(identity: AuthIdentity): AuthIdentityView {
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

  private toSessionView(session: Session): SessionView {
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
