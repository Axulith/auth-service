import { Module } from '@nestjs/common';
import { CommonModule } from '../../../common/common.module';
import { TokensService } from './application/tokens.service';
import { TokensGrpcController } from './transport/tokens.grpc.controller';

@Module({
  imports: [CommonModule],
  controllers: [TokensGrpcController],
  providers: [TokensService],
  exports: [TokensService],
})
export class TokensModule {}
