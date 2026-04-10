import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Env } from 'src/config';
import { AccessTokenService } from '../services/access-token.service';
import type { AccessTokenJwtPayload, AuthenticatedUserContext } from '../types';

/**
 * Passport JWT for future HTTP endpoints (same validation rules as gRPC {@link AccessTokenService.verifyTokenString}).
 */
@Injectable()
export class JwtAccessStrategy extends PassportStrategy(
  Strategy,
  'jwt-access',
) {
  constructor(
    config: ConfigService<Env, true>,
    private readonly accessTokenService: AccessTokenService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_SECRET', { infer: true }),
      issuer: config.get('JWT_ISSUER', { infer: true }),
      audience: config.get('JWT_AUDIENCE', { infer: true }),
    });
  }

  validate(payload: AccessTokenJwtPayload): Promise<AuthenticatedUserContext> {
    try {
      this.accessTokenService.validatePayloadAfterDecode(payload);

      const result: AuthenticatedUserContext = {
        userId: payload.sub,
      };

      if (payload.jti) {
        result.sessionId = payload.jti;
      }

      return Promise.resolve(result);
    } catch {
      throw new UnauthorizedException();
    }
  }
}
