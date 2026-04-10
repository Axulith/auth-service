import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from '../../../database/prisma.module';
import { IdentityService } from './application/identity.service';
import { IdentityGrpcController } from './transport/identity.grpc.controller';

@Module({
  imports: [ConfigModule, PrismaModule],
  controllers: [IdentityGrpcController],
  providers: [IdentityService],
  exports: [IdentityService],
})
export class IdentityModule {}
