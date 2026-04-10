import { Injectable } from '@nestjs/common';
import { PrismaService } from 'src/database';

export interface IBaseRepository<T, CreateData, UpdateData> {
  create(data: CreateData): Promise<T>;
  findById(id: string): Promise<T | null>;
  findOne(where: unknown): Promise<T | null>;
  findMany(where?: unknown): Promise<T[]>;
  update(id: string, data: UpdateData): Promise<T>;
  delete(id: string): Promise<T>;
}

@Injectable()
export abstract class BaseRepository<
  T,
  CreateData,
  UpdateData,
> implements IBaseRepository<T, CreateData, UpdateData> {
  protected constructor(protected readonly prisma: PrismaService) {}

  abstract create(data: CreateData): Promise<T>;
  abstract findById(id: string): Promise<T | null>;
  abstract findOne(where: unknown): Promise<T | null>;
  abstract findMany(where?: unknown): Promise<T[]>;
  abstract update(id: string, data: UpdateData): Promise<T>;
  abstract delete(id: string): Promise<T>;
}
