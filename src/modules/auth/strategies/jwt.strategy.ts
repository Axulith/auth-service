import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { passportJwtSecret } from 'jwks-rsa';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Env } from 'src/config';
import type { AuthenticatedUser } from '../interfaces';
import type { KeycloakJwtPayload } from '../interfaces/keycloak-jwt-payload.interface';
import { KeycloakUserMapper } from '../mappers/keycloak-user.mapper';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    config: ConfigService<Env, true>,
    private readonly keycloakUserMapper: KeycloakUserMapper,
  ) {
    const issuer = config.get('OIDC_ISSUER', { infer: true });
    const audience = config.get('OIDC_AUDIENCE', { infer: true });
    const configuredJwks = config.get('OIDC_JWKS_URI', { infer: true });
    const jwksUri =
      configuredJwks ??
      `${issuer.replace(/\/$/, '')}/protocol/openid-connect/certs`;

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKeyProvider: passportJwtSecret({
        cache: true,
        rateLimit: true,
        jwksRequestsPerMinute: 10,
        jwksUri,
      }),
      issuer,
      audience: audience.length === 1 ? audience[0] : audience,
      algorithms: ['RS256'],
    });
  }

  validate(payload: KeycloakJwtPayload): AuthenticatedUser {
    if (!payload?.sub) {
      throw new UnauthorizedException('Token missing subject');
    }
    return this.keycloakUserMapper.fromPayload(payload);
  }
}
