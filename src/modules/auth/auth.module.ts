import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { PassportModule } from '@nestjs/passport';
import { PrismaModule } from 'src/database';
import { CommonModule } from '../../common/common.module';
import { AuthExceptionFilter } from '../../common/exceptions';
import { JwtAccessAuthGuard } from '../../common/guards';
import { JwtAccessStrategy } from '../../common/strategies';
import { AuthService } from './auth.service';
import { CredentialsModule } from './credentials/credentials.module';
import { JwtAuthGuard, RolesGuard } from './guards';
import { AuthHealthGrpcController } from './health/transport/auth-health.grpc.controller';
import { IdentityModule } from './identity/identity.module';
import { KeycloakUserMapper } from './mappers';
import { SessionsModule } from './sessions/sessions.module';
import { JwtStrategy } from './strategies';
import { TokensModule } from './tokens/tokens.module';
import {
  ResourceServerAdminController,
  ResourceServerAuthController,
} from './transport/resource-server.http.controller';

@Module({
  imports: [
    ConfigModule,
    PrismaModule,
    CommonModule,
    PassportModule.register({ defaultStrategy: 'jwt-access' }),
    CredentialsModule,
    IdentityModule,
    SessionsModule,
    TokensModule,
  ],
  controllers: [
    AuthHealthGrpcController,
    ResourceServerAuthController,
    ResourceServerAdminController,
  ],
  providers: [
    AuthService,
    JwtAccessStrategy,
    JwtAccessAuthGuard,
    KeycloakUserMapper,
    JwtStrategy,
    JwtAuthGuard,
    RolesGuard,
    {
      provide: APP_FILTER,
      useClass: AuthExceptionFilter,
    },
  ],
  exports: [
    AuthService,
    CommonModule,
    JwtAccessAuthGuard,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class AuthModule {}
