import { Injectable } from '@nestjs/common';
import { AuthIdentity, AuthIdentityStatus, type Prisma } from '@prisma/client';
import { PrismaService } from 'src/database';
import { BaseRepository } from './base.repository';

export type CreateAuthIdentityData = Omit<
  AuthIdentity,
  'id' | 'createdAt' | 'updatedAt'
>;
export type UpdateAuthIdentityData = Partial<
  Pick<AuthIdentity, 'status' | 'lastLoginAt' | 'passwordChangedAt'>
>;

@Injectable()
export class AuthIdentityRepository extends BaseRepository<
  AuthIdentity,
  CreateAuthIdentityData,
  UpdateAuthIdentityData
> {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  create(data: CreateAuthIdentityData): Promise<AuthIdentity> {
    return this.prisma.authIdentity.create({
      data,
      include: {
        localCredential: true,
      },
    });
  }

  findById(id: string): Promise<AuthIdentity | null> {
    return this.prisma.authIdentity.findUnique({
      where: { id },
      include: {
        localCredential: true,
      },
    });
  }

  findOne(where: Prisma.AuthIdentityWhereInput): Promise<AuthIdentity | null> {
    return this.prisma.authIdentity.findFirst({
      where,
      include: {
        localCredential: true,
      },
    });
  }

  findMany(where?: Prisma.AuthIdentityWhereInput): Promise<AuthIdentity[]> {
    return this.prisma.authIdentity.findMany({
      where,
      include: {
        localCredential: true,
      },
    });
  }

  update(id: string, data: UpdateAuthIdentityData): Promise<AuthIdentity> {
    return this.prisma.authIdentity.update({
      where: { id },
      data,
      include: {
        localCredential: true,
      },
    });
  }

  delete(id: string): Promise<AuthIdentity> {
    return this.prisma.authIdentity.delete({
      where: { id },
      include: {
        localCredential: true,
      },
    });
  }

  findByEmail(email: string): Promise<AuthIdentity | null> {
    return this.prisma.authIdentity.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: {
        localCredential: true,
      },
    });
  }

  findByUserId(userId: string): Promise<AuthIdentity | null> {
    return this.prisma.authIdentity.findUnique({
      where: { userId },
      include: {
        localCredential: true,
      },
    });
  }

  updateStatus(id: string, status: AuthIdentityStatus): Promise<AuthIdentity> {
    return this.prisma.authIdentity.update({
      where: { id },
      data: { status },
      include: {
        localCredential: true,
      },
    });
  }

  updateLastLogin(id: string): Promise<AuthIdentity> {
    return this.prisma.authIdentity.update({
      where: { id },
      data: { lastLoginAt: new Date() },
      include: {
        localCredential: true,
      },
    });
  }
}
