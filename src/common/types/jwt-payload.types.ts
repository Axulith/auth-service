/**
 * Claims emitted in access tokens (JWT). `jti` binds the token to a Session row for revocation.
 */
export type AccessTokenJwtPayload = {
  sub: string;
  jti?: string;
  /** First-party frontend category (aligned with gateway). */
  fac?: string;
  email?: string;
  /** Platform roles for local accounts (lowercase, e.g. `admin`, `member`). */
  roles?: string[] | string;
  iss?: string;
  aud?: string | string[];
  iat?: number;
  exp?: number;
};

/** User context attached after successful JWT validation (HTTP guards / future controllers). */
export type AuthenticatedUserContext = {
  userId: string;
  sessionId?: string;
};
