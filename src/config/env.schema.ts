import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  AUTH_GRPC_URL: z.string().default('localhost:50051'),
  GATEWAY_INTERNAL_URL: z.string().default('http://localhost:3000'),
  SERVICE_NAME: z.string().default('auth-service'),
  SERVICE_VERSION: z.string().default('1.0.0'),
  NATS_URL: z.string().min(1).default('nats://localhost:4222'),
  NATS_PLATFORM_EVENTS_SUBJECT: z
    .string()
    .min(1)
    .default('axulith.platform.events'),
  JWT_SECRET: z.string().min(32),
  JWT_ISSUER: z.string().default('axulith-auth'),
  JWT_AUDIENCE: z.string().default('axulith-services'),
  ACCESS_TOKEN_EXPIRES_IN_SEC: z.coerce.number().int().positive().default(3600),
  REFRESH_TOKEN_EXPIRES_IN_SEC: z.coerce
    .number()
    .int()
    .positive()
    .default(86400),
  ONE_TIME_TOKEN_EXPIRES_IN_SEC: z.coerce
    .number()
    .int()
    .positive()
    .default(900),
  JWT_ALLOW_STATELESS_ACCESS: z
    .string()
    .transform((val) => val === 'true')
    .default(false),
  REDIS_URL: z.string().optional(),
  CACHE_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  /**
   * Keycloak (or any OIDC provider) realm issuer URL, e.g.
   * `http://localhost:8080/realms/myrealm` — must match the `iss` claim.
   */
  OIDC_ISSUER: z.string().url().default('http://localhost:8080/realms/axulith'),
  /**
   * Expected access token audience (`aud`). Comma-separated for multiple values.
   * Must match what Keycloak puts on the token (often your confidential client's client id).
   */
  OIDC_AUDIENCE: z
    .string()
    .min(1)
    .default('axulith-api')
    .transform((raw) =>
      raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0),
    ),
  /** Override JWKS URL if it is not `{issuer}/protocol/openid-connect/certs`. */
  OIDC_JWKS_URI: z.string().url().optional(),
  /**
   * Optional Keycloak client id used to read `resource_access[clientId].roles`
   * into the normalized user's combined role list.
   */
  OIDC_RESOURCE_CLIENT_ID: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;
