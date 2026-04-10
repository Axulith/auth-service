/**
 * Relevant claims from a Keycloak access token (OIDC / OAuth2 resource server).
 * @see https://www.keycloak.org/docs/latest/securing_apps/#_accesstoken
 */
export interface KeycloakRealmAccess {
  roles?: string[];
}

export interface KeycloakResourceAccessEntry {
  roles?: string[];
}

export interface KeycloakJwtPayload {
  sub: string;
  iss?: string;
  aud?: string | string[];
  exp?: number;
  iat?: number;
  email?: string;
  preferred_username?: string;
  realm_access?: KeycloakRealmAccess;
  resource_access?: Record<string, KeycloakResourceAccessEntry | undefined>;
}
