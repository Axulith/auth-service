# Multi-stage: install deps -> build -> runtime-only deps -> final runtime image.

FROM node:22-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN apk add --no-cache protobuf && corepack enable

FROM base AS deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --store-dir /pnpm/store && \
  pnpm approve-builds --all && \
  pnpm rebuild

# One-off / CI: prisma migrate deploy (needs schema + migrations; deps alone is not enough).
FROM deps AS migrate
COPY prisma ./prisma

FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . ./
RUN pnpm prisma generate
RUN pnpm run build

FROM base AS prod-deps
COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-store,target=/pnpm/store \
  pnpm install --frozen-lockfile --prod --store-dir /pnpm/store && \
  pnpm approve-builds --all && \
  pnpm rebuild

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -g 1001 -S nodejs && adduser -S nestjs -u 1001 -G nodejs
COPY --from=prod-deps --chown=nestjs:nodejs /app/node_modules ./node_modules
COPY --from=build --chown=nestjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist
COPY --from=build --chown=nestjs:nodejs /app/package.json ./
COPY --from=build --chown=nestjs:nodejs /app/contracts ./contracts
USER nestjs
EXPOSE 3001
EXPOSE 50051
CMD ["node", "dist/main.js"]
