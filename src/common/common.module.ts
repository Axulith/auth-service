import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import type { Env } from '../config';
import { CacheService } from './cache/cache.service';
import { AuthIdentityRepository } from './repositories/auth-identity.repository';
import { SessionRepository } from './repositories/session.repository';
import { AccessTokenService } from './services/access-token.service';
import { SessionService } from './services/session.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.getOrThrow('JWT_SECRET', { infer: true }),
        signOptions: {
          issuer: config.get('JWT_ISSUER', { infer: true }),
          audience: config.get('JWT_AUDIENCE', { infer: true }),
          expiresIn: `${config.get('ACCESS_TOKEN_EXPIRES_IN_SEC', { infer: true })}s`,
        },
        verifyOptions: {
          issuer: config.get('JWT_ISSUER', { infer: true }),
          audience: config.get('JWT_AUDIENCE', { infer: true }),
        },
      }),
    }),
  ],
  providers: [
    CacheService,
    AccessTokenService,
    SessionService,
    AuthIdentityRepository,
    SessionRepository,
  ],
  exports: [
    CacheService,
    AccessTokenService,
    SessionService,
    AuthIdentityRepository,
    SessionRepository,
  ],
})
export class CommonModule {}
