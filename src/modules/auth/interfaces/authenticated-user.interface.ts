import type { KeycloakResourceAccessEntry } from './keycloak-jwt-payload.interface';

/**
 * Normalized principal after JWT validation, ready for guards and handlers.
 */
export interface AuthenticatedUser {
  readonly sub: string;
  readonly email?: string;
  readonly preferredUsername?: string;
  readonly realmRoles: readonly string[];
  /** Raw Keycloak `resource_access` map (client id → roles). */
  readonly resourceAccess: Readonly<
    Record<string, KeycloakResourceAccessEntry | undefined>
  >;
  /** Realm roles plus roles for the configured OIDC resource client when set. */
  readonly allRoles: readonly string[];
}
