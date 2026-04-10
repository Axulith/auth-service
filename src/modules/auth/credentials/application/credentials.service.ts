import { Injectable } from '@nestjs/common';
import {
  AuthEventType,
  AuthIdentityStatus,
  Prisma,
  type AuthIdentity,
  type LocalCredential,
  type Session as PrismaSession,
} from '@prisma/client';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { normalizeFrontendAppCategory } from 'src/common/constants';
import { platformUserRoleToJwtClaim } from 'src/common/utils';
import { AccessTokenService } from 'src/common/services/access-token.service';
import { SessionService } from 'src/common/services/session.service';
import { PrismaService } from 'src/database';
import { PlatformEventsPublisher } from 'src/platform-events';
import type {
  SessionView,
  SignInWithPasswordResponse,
  SignUpWithPasswordResponse,
} from '../../../../grpc/generated/auth/v1/auth';

export interface ICredentialsService {
  signUpWithPassword(params: {
    userId: string;
    email: string;
    password: string;
  }): Promise<SignUpWithPasswordResponse>;

  signInWithPassword(params: {
    email: string;
    password: string;
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
    frontendAppCategory?: string;
  }): Promise<SignInWithPasswordResponse>;
}

@Injectable()
export class CredentialsService implements ICredentialsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessionService: SessionService,
    private readonly accessTokenService: AccessTokenService,
    private readonly platformEvents: PlatformEventsPublisher,
  ) {}

  async signUpWithPassword(params: {
    userId: string;
    email: string;
    password: string;
  }): Promise<SignUpWithPasswordResponse> {
    const email = params.email.trim().toLowerCase();
    const userId = params.userId?.trim() || randomUUID();

    // Check if identity already exists
    const existingIdentity = await this.prisma.authIdentity.findUnique({
      where: { email },
      include: { localCredential: true },
    });

    if (existingIdentity) {
      return {
        success: false,
        error: 'Email already registered',
        identity: undefined,
      };
    }

    // Hash password
    const passwordHash = await argon2.hash(params.password);

    // Create identity and local credential in transaction
    const identity = await this.prisma.$transaction(async (tx) => {
      const newIdentity = await tx.authIdentity.create({
        data: {
          userId,
          email,
          // Local password signup has no email-verification step wired yet; sign-in requires ACTIVE.
          status: AuthIdentityStatus.ACTIVE,
          emailVerified: false,
        },
      });

      await tx.localCredential.create({
        data: {
          authIdentityId: newIdentity.id,
          passwordHash,
        },
      });

      return newIdentity;
    });

    await this.recordAuthEvent(identity.id, AuthEventType.SIGN_UP);
    this.platformEvents.publishPrivate({
      eventType: 'auth.signup.completed',
      level: 'success',
      title: 'User signed up',
      description: 'A new user completed local password sign up.',
      payload: { userId: identity.userId },
    });
    this.platformEvents.publishPublic({
      recipientSubject: identity.userId,
      eventType: 'auth.signup.completed',
      level: 'success',
      title: 'Welcome to Axulith',
      description: 'Your account was created successfully.',
      payload: { userId: identity.userId },
    });

    return {
      success: true,
      error: '',
      identity: this.toIdentityView(identity),
    };
  }

  async signInWithPassword(params: {
    email: string;
    password: string;
    deviceId?: string;
    userAgent?: string;
    ipAddress?: string;
    frontendAppCategory?: string;
  }): Promise<SignInWithPasswordResponse> {
    const email = params.email.trim().toLowerCase();

    const identity = await this.prisma.authIdentity.findUnique({
      where: { email },
      include: { localCredential: true },
    });

    if (!identity || !identity.localCredential) {
      await this.recordAuthEvent(null, AuthEventType.SIGN_IN_FAILED, {
        email,
        reason: 'identity_not_found',
      });
      this.platformEvents.publishPrivate({
        eventType: 'auth.signin.failed',
        level: 'warning',
        title: 'Sign in failed',
        description: 'Sign in attempt failed because the identity was not found.',
        payload: { email, reason: 'identity_not_found' },
      });
      return {
        success: false,
        error: 'Invalid credentials',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    const isValidPassword = await argon2.verify(
      identity.localCredential.passwordHash,
      params.password,
    );

    if (!isValidPassword) {
      await this.recordAuthEvent(identity.id, AuthEventType.SIGN_IN_FAILED, {
        reason: 'invalid_password',
      });
      this.platformEvents.publishPrivate({
        eventType: 'auth.signin.failed',
        level: 'warning',
        title: 'Sign in failed',
        description: 'Sign in attempt failed due to invalid password.',
        payload: { userId: identity.userId, reason: 'invalid_password' },
      });
      return {
        success: false,
        error: 'Invalid credentials',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    // Check if identity is active
    if (identity.status !== AuthIdentityStatus.ACTIVE) {
      return {
        success: false,
        error: 'Account is not active',
        accessToken: '',
        refreshToken: '',
        identity: undefined,
        session: undefined,
      };
    }

    const frontendCategory = normalizeFrontendAppCategory(
      params.frontendAppCategory,
    );

    const sessionId = randomUUID();
    const refreshSecret = this.sessionService.issueRefreshTokenSecret();
    const rawRefresh = this.sessionService.toRefreshToken(
      sessionId,
      refreshSecret,
    );
    const refreshTokenHash =
      await this.sessionService.hashRefreshToken(rawRefresh);

    const session = await this.sessionService.createSession({
      id: sessionId,
      authIdentityId: identity.id,
      refreshTokenHash,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      deviceId: params.deviceId,
      userAgent: params.userAgent,
      ipAddress: params.ipAddress,
      frontendAppCategory: frontendCategory ?? null,
    });

    const accessToken = await this.accessTokenService.signAccessToken({
      userId: identity.userId,
      email: identity.email ?? undefined,
      sessionId: session.id,
      frontendAppCategory: frontendCategory,
      roles: [platformUserRoleToJwtClaim(identity.role)],
    });

    // Update last login
    await this.prisma.authIdentity.update({
      where: { id: identity.id },
      data: { lastLoginAt: new Date() },
    });

    await this.recordAuthEvent(identity.id, AuthEventType.SIGN_IN_SUCCESS);
    this.platformEvents.publishPrivate({
      eventType: 'auth.signin.succeeded',
      level: 'success',
      title: 'Sign in succeeded',
      description: 'A user authenticated and started a new session.',
      payload: {
        userId: identity.userId,
        sessionId: session.id,
        frontendAppCategory: frontendCategory ?? null,
      },
    });
    this.platformEvents.publishPublic({
      recipientSubject: identity.userId,
      eventType: 'auth.session.started',
      level: 'success',
      title: 'Session started',
      description: 'You signed in successfully and a new session is active.',
      payload: {
        sessionId: session.id,
        frontendAppCategory: frontendCategory ?? null,
      },
    });

    return {
      success: true,
      error: '',
      accessToken,
      refreshToken: rawRefresh,
      identity: this.toIdentityView(identity),
      session: this.toSessionView(session),
    };
  }

  private async recordAuthEvent(
    authIdentityId: string | null,
    type: AuthEventType,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.authEvent.create({
      data: {
        authIdentityId,
        type,
        metadata:
          metadata === undefined
            ? undefined
            : (metadata as Prisma.InputJsonValue),
      },
    });
  }

  private toIdentityView(
    identity: AuthIdentity & { localCredential?: LocalCredential | null },
  ) {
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
