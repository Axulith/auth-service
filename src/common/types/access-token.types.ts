export interface JwtTokenContext {
  userId: string;
  email: string;
  iat: number;
  exp: number;
  iss: string;
  aud: string;
  /** Mirrors JWT claim `fac` when present. */
  frontendAppCategory?: string;
  /** Session row id when the token is session-bound (`jti`). */
  sessionId?: string;
  /** Normalized role strings from JWT `roles` claim. */
  roles?: string[];
}

export interface AccessTokenPayload {
  userId: string;
  email?: string;
  sessionId?: string;
  /** Stored as JWT claim `fac` when set. */
  frontendAppCategory?: string;
  /** Emitted as JWT `roles` (string array). */
  roles?: string[];
}
