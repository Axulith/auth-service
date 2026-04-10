import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Env } from 'src/config';
import { CacheService } from '../cache/cache.service';
import {
  MissingTokenDataException,
  RefreshTokenException,
} from '../exceptions/token.exceptions';
import type {
  AccessTokenJwtPayload,
  AccessTokenPayload,
  JwtTokenContext,
} from '../types';

function normalizeRolesClaim(
  raw: string[] | string | undefined,
): string[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t.length > 0 ? [t] : undefined;
  }
  if (!Array.isArray(raw)) {
    return undefined;
  }
  const out = raw.filter(
    (r): r is string => typeof r === 'string' && r.length > 0,
  );
  return out.length > 0 ? out : undefined;
}

function decodedToContext(decoded: AccessTokenJwtPayload): JwtTokenContext {
  const aud = decoded.aud;
  const audStr = Array.isArray(aud) ? aud[0] : aud;
  const sessionId =
    typeof decoded.jti === 'string' && decoded.jti.length > 0
      ? decoded.jti
      : undefined;
  return {
    userId: decoded.sub,
    email: typeof decoded.email === 'string' ? decoded.email : '',
    iat: decoded.iat ?? 0,
    exp: decoded.exp ?? 0,
    iss: typeof decoded.iss === 'string' ? decoded.iss : '',
    aud: typeof audStr === 'string' ? audStr : '',
    frontendAppCategory:
      typeof decoded.fac === 'string' ? decoded.fac : undefined,
    sessionId,
    roles: normalizeRolesClaim(decoded.roles),
  };
}

@Injectable()
export class AccessTokenService {
  private readonly logger = new Logger(AccessTokenService.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly cache: CacheService,
  ) {}

  async signToken(payload: AccessTokenPayload): Promise<string> {
    try {
      const tokenPayload: Record<string, unknown> = {
        sub: payload.userId,
        email: payload.email,
        jti: payload.sessionId,
      };
      if (payload.frontendAppCategory) {
        tokenPayload.fac = payload.frontendAppCategory;
      }
      if (payload.roles?.length) {
        tokenPayload.roles = payload.roles;
      }

      const token = await this.jwt.signAsync(tokenPayload, {
        issuer: this.config.get('JWT_ISSUER', { infer: true }),
        audience: this.config.get('JWT_AUDIENCE', { infer: true }),
        expiresIn: `${this.config.get('ACCESS_TOKEN_EXPIRES_IN_SEC', { infer: true })}s`,
      });

      const decoded = await this.jwt.verifyAsync<AccessTokenJwtPayload>(token);
      const context = decodedToContext(decoded);
      const cacheKey = CacheService.KEYS.ACCESS_TOKEN(token);
      this.cache.set(
        cacheKey,
        context,
        this.config.get('ACCESS_TOKEN_EXPIRES_IN_SEC', { infer: true }),
      );

      return token;
    } catch (error) {
      this.logger.error('Failed to sign access token', error);
      throw new InternalServerErrorException('Failed to sign access token');
    }
  }

  // Alias for backward compatibility
  async signAccessToken(payload: AccessTokenPayload): Promise<string> {
    return this.signToken(payload);
  }

  async verifyTokenString(token?: string): Promise<JwtTokenContext | null> {
    if (!token) {
      return null;
    }

    try {
      const cacheKey = CacheService.KEYS.ACCESS_TOKEN(token);
      const unverified = this.jwt.decode(token, {
        complete: false,
      });
      const sessionBound =
        typeof unverified?.jti === 'string' && unverified.jti.length > 0;

      if (!sessionBound) {
        const cachedContext = this.cache.get<JwtTokenContext>(cacheKey);
        if (cachedContext) {
          return cachedContext;
        }
      }

      const decoded = await this.jwt.verifyAsync<AccessTokenJwtPayload>(token);
      const context = decodedToContext(decoded);

      if (!context.sessionId) {
        this.cache.set(
          cacheKey,
          context,
          this.config.get('ACCESS_TOKEN_EXPIRES_IN_SEC', { infer: true }),
        );
      }

      return context;
    } catch (error) {
      this.logger.debug(`Invalid access token: ${(error as Error).message}`);
      return null;
    }
  }

  // Alias for backward compatibility
  validatePayloadAfterDecode(payload: AccessTokenJwtPayload): void {
    const tokenContext = decodedToContext(payload);

    if (!tokenContext.userId) {
      throw new MissingTokenDataException('Invalid token: missing userId');
    }
  }

  private generateTokenFromContext(context: JwtTokenContext): string {
    // This is a simplified approach - in practice, you'd need to reconstruct the token
    return `reconstructed_${context.userId}_${context.iat}`;
  }

  hashRefreshToken(token: string): Promise<string> {
    // Simple hash for refresh tokens - in production, use bcrypt or argon2
    return Promise.resolve(Buffer.from(token).toString('base64'));
  }

  async verifyRefreshToken(token: string, hash: string): Promise<boolean> {
    try {
      const tokenHash = await this.hashRefreshToken(token);
      return tokenHash === hash;
    } catch (error) {
      this.logger.error('Failed to verify refresh token', error);
      return false;
    }
  }

  invalidateToken(token: string): Promise<void> {
    const cacheKey = CacheService.KEYS.ACCESS_TOKEN(token);
    this.cache.del(cacheKey);
    return Promise.resolve();
  }

  async parseRefreshToken(token: string): Promise<{ sessionId: string }> {
    try {
      const payload = await this.jwt.verifyAsync<{ sessionId: string }>(token);
      return payload;
    } catch (error) {
      this.logger.error('Failed to parse refresh token', error);
      throw new RefreshTokenException('Invalid refresh token');
    }
  }
}
