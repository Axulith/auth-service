import { Global, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PlatformEventsPublisher } from './platform-events.publisher';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [PlatformEventsPublisher],
  exports: [PlatformEventsPublisher],
})
export class PlatformEventsModule {}
