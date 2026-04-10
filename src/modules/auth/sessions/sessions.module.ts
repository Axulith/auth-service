import { Module } from '@nestjs/common';
import { CommonModule } from '../../../common/common.module';
import { PrismaModule } from '../../../database/prisma.module';
import { SessionsService } from './application/sessions.service';
import { SessionsGrpcController } from './transport/sessions.grpc.controller';

@Module({
  imports: [PrismaModule, CommonModule],
  controllers: [SessionsGrpcController],
  providers: [SessionsService],
  exports: [SessionsService],
})
export class SessionsModule {}
