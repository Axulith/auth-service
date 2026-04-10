# Axulith Auth Service

`auth-service` is the authentication boundary for Axulith.

It owns:
- auth health/status reporting
- access-token validation
- future session, refresh-token, and auth policy flows

It does not own:
- user profile data
- GraphQL exposure
- persistence from other domains

Service-specific rules: [`AGENTS.md`](./AGENTS.md). Platform rules: [`../AGENTS.md`](../AGENTS.md).

## Stack

- NestJS
- gRPC with protobuf contracts
- TypeScript

## Runtime Endpoints

- HTTP health: `http://localhost:3001/health`
- gRPC: `0.0.0.0:50051`

In Docker Compose, the gateway should reach this service through `auth-service:50051`.

## Contract

Proto source of truth in the monorepo: [`../contracts/auth/v1/auth.proto`](../contracts/auth/v1/auth.proto)

Vendored copy used when `auth-service` builds outside the monorepo:
- [`contracts/auth/v1/auth.proto`](./contracts/auth/v1/auth.proto)

Generated TypeScript transport artifacts:
- [`src/grpc/generated/auth/v1/auth.ts`](./src/grpc/generated/auth/v1/auth.ts)

Current RPC methods:
- `GetAuthStatus()`
- `ValidateAccessToken(access_token)`

Current demo behavior:
- tokens starting with `demo-` are treated as valid
- the token subject is the token value without the `demo-` prefix

Example:
- `demo-user-123` -> `valid: true`, `subject: "user-123"`

## Configuration

Copy [`./.env.example`](./.env.example) to `.env` when running the service outside Docker.

Important variables:
- `PORT`: HTTP port for health checks
- `NODE_ENV`: runtime mode
- `AUTH_GRPC_URL`: gRPC bind address
- `GATEWAY_INTERNAL_URL`: internal gateway reference

## Local Development

Install dependencies:

```bash
pnpm install
pnpm run contracts:sync
pnpm run proto:generate
```

Run locally:

```bash
pnpm run start
pnpm run start:dev
pnpm run build
pnpm run start:prod
```

Run tests:

```bash
pnpm run test
pnpm run test:e2e
pnpm run test:cov
```

## Docker

This service has its own image definition in [`Dockerfile`](./Dockerfile).

From the repository root:

```bash
docker compose --profile dev up --build auth-service-dev
docker compose --profile prod up --build auth-service
```

## Notes

- `auth-service` is the source of truth for authentication, not the gateway.
- Transport contracts are versioned under `auth.v1`.
- If the contract changes, update the shared proto first and then refresh the vendored service copy.
