import { Injectable } from '@nestjs/common';
import { Session, SessionStatus, type Prisma } from '@prisma/client';
import { PrismaService } from 'src/database';
import { BaseRepository } from './base.repository';

export type CreateSessionData = Omit<
  Session,
  'id' | 'createdAt' | 'updatedAt'
> & { id?: string };
export type UpdateSessionData = Partial<
  Pick<Session, 'status' | 'expiresAt' | 'revokedAt'>
>;

@Injectable()
export class SessionRepository extends BaseRepository<
  Session,
  CreateSessionData,
  UpdateSessionData
> {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  async create(data: CreateSessionData): Promise<Session> {
    const { id, ...fields } = data;
    return this.prisma.session.create({
      data: {
        ...fields,
        ...(id !== undefined ? { id } : {}),
      },
      include: {
        authIdentity: true,
      },
    });
  }

  async findById(id: string): Promise<Session | null> {
    return this.prisma.session.findUnique({
      where: { id },
      include: {
        authIdentity: true,
      },
    });
  }

  async findOne(where: Prisma.SessionWhereInput): Promise<Session | null> {
    return this.prisma.session.findFirst({
      where,
      include: {
        authIdentity: true,
      },
    });
  }

  async findMany(where?: Prisma.SessionWhereInput): Promise<Session[]> {
    return this.prisma.session.findMany({
      where,
      include: {
        authIdentity: true,
      },
    });
  }

  async update(id: string, data: UpdateSessionData): Promise<Session> {
    return this.prisma.session.update({
      where: { id },
      data,
      include: {
        authIdentity: true,
      },
    });
  }

  async delete(id: string): Promise<Session> {
    return this.prisma.session.delete({
      where: { id },
      include: {
        authIdentity: true,
      },
    });
  }

  async findByRefreshToken(refreshTokenHash: string): Promise<Session | null> {
    return this.prisma.session.findFirst({
      where: {
        refreshTokenHash,
        status: SessionStatus.ACTIVE,
      },
      include: {
        authIdentity: true,
      },
    });
  }

  async findByUserId(userId: string): Promise<Session[]> {
    return this.prisma.session.findMany({
      where: {
        authIdentity: { userId },
        status: SessionStatus.ACTIVE,
      },
      include: {
        authIdentity: true,
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async revokeSession(id: string, reason = 'revoked'): Promise<Session> {
    return this.prisma.session.update({
      where: { id },
      data: {
        status: SessionStatus.REVOKED,
        revokedAt: new Date(),
        revokeReason: reason,
      },
      include: {
        authIdentity: true,
      },
    });
  }

  async revokeAllSessionsByIdentity(
    authIdentityId: string,
  ): Promise<{ count: number }> {
    const result = await this.prisma.session.updateMany({
      where: {
        authIdentityId,
        status: SessionStatus.ACTIVE,
      },
      data: {
        status: SessionStatus.REVOKED,
        revokedAt: new Date(),
      },
    });

    return { count: result.count };
  }

  async rotateRefreshToken(
    id: string,
    newRefreshTokenHash: string,
  ): Promise<Session> {
    return this.prisma.session.update({
      where: { id },
      data: {
        refreshTokenHash: newRefreshTokenHash,
      },
      include: {
        authIdentity: true,
      },
    });
  }
}
