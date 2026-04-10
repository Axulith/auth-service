import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type AuthIdentity } from '@prisma/client';
import type { Env } from 'src/config';
import { PrismaService } from 'src/database';
import {
  type AuthIdentityView,
  type GetIdentityByEmailResponse,
  type GetIdentityByUserIdResponse,
} from '../../../../grpc/generated/auth/v1/auth';

export interface IIdentityService {
  getIdentityByUserId(userId: string): Promise<GetIdentityByUserIdResponse>;
  getIdentityByEmail(email: string): Promise<GetIdentityByEmailResponse>;
}

@Injectable()
export class IdentityService implements IIdentityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async getIdentityByUserId(
    userId: string,
  ): Promise<GetIdentityByUserIdResponse> {
    const identity = await this.prisma.authIdentity.findUnique({
      where: { userId },
    });

    if (!identity) {
      return { found: false, identity: undefined };
    }

    return {
      found: true,
      identity: this.toIdentityView(identity),
    };
  }

  async getIdentityByEmail(email: string): Promise<GetIdentityByEmailResponse> {
    const normalizedEmail = email.trim().toLowerCase();
    const identity = await this.prisma.authIdentity.findUnique({
      where: { email: normalizedEmail },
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
}
