import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NatsInboundController } from './nats-inbound.controller';

@Module({
  imports: [ConfigModule],
  controllers: [NatsInboundController],
})
export class NatsInboundModule {}
