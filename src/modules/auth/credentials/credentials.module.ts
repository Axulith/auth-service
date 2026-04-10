import { Module } from '@nestjs/common';
import { CommonModule } from '../../../common/common.module';
import { PrismaModule } from '../../../database/prisma.module';
import { CredentialsService } from './application/credentials.service';
import { CredentialsGrpcController } from './transport/credentials.grpc.controller';

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [CredentialsGrpcController],
  providers: [CredentialsService],
  exports: [CredentialsService],
})
export class CredentialsModule {}
