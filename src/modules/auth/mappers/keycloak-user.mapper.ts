import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from 'src/config';
import type { AuthenticatedUser } from '../interfaces';
import type { KeycloakJwtPayload } from '../interfaces/keycloak-jwt-payload.interface';

@Injectable()
export class KeycloakUserMapper {
  constructor(private readonly config: ConfigService<Env, true>) {}

  fromPayload(payload: KeycloakJwtPayload): AuthenticatedUser {
    const realmRoles = Object.freeze([...(payload.realm_access?.roles ?? [])]);

    const resourceAccess = Object.freeze({ ...payload.resource_access });

    const resourceClientId = this.config.get('OIDC_RESOURCE_CLIENT_ID', {
      infer: true,
    });
    const clientRoles = resourceClientId
      ? [...(payload.resource_access?.[resourceClientId]?.roles ?? [])]
      : [];

    const allRoles = Object.freeze([
      ...new Set([...realmRoles, ...clientRoles]),
    ]);

    return Object.freeze({
      sub: payload.sub,
      email: payload.email,
      preferredUsername: payload.preferred_username,
      realmRoles,
      resourceAccess,
      allRoles,
    });
  }
}
