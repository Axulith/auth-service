import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { CorrelationIdInterceptor, LoggingInterceptor } from './common';
import { envSchema } from './config';
import { PrismaModule } from './database';
import { AuthModule } from './modules/auth/auth.module';
import { HealthModule } from './modules/health/health.module';
import { NatsInboundModule } from './nats';
import { PlatformEventsModule } from './platform-events';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (config: Record<string, unknown>) => envSchema.parse(config),
    }),
    PrismaModule,
    HealthModule,
    NatsInboundModule,
    PlatformEventsModule,
    AuthModule,
  ],
  providers: [
    { provide: APP_INTERCEPTOR, useClass: CorrelationIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: LoggingInterceptor },
  ],
})
export class AppModule {}
