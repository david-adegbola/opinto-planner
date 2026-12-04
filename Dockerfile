# syntax=docker/dockerfile:1.7

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
ENV TZ="Europe/Helsinki"
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT="0"
RUN apk add --no-cache tzdata libc6-compat && corepack enable && corepack prepare pnpm@9.15.4 --activate
WORKDIR /app

FROM base AS deps
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY apps/api/package.json ./apps/api/package.json
COPY apps/worker/package.json ./apps/worker/package.json
COPY packages/domain/package.json ./packages/domain/package.json
COPY packages/scheduling-engine/package.json ./packages/scheduling-engine/package.json
COPY packages/uef-connectors/package.json ./packages/uef-connectors/package.json
COPY packages/db/package.json ./packages/db/package.json
RUN --mount=type=cache,id=pnpm,target=/pnpm/store pnpm install --frozen-lockfile

FROM deps AS builder
COPY . .
RUN pnpm -r build

FROM base AS api
ENV NODE_ENV=production
USER node
COPY --from=builder --chown=node:node /app /app
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/health || exit 1
CMD ["pnpm", "--filter", "@uef-planner/api", "start"]

FROM base AS worker
ENV NODE_ENV=production
USER node
COPY --from=builder --chown=node:node /app /app
CMD ["pnpm", "--filter", "@uef-planner/worker", "start"]

FROM base AS web
ENV NODE_ENV=production
USER node
COPY --from=builder --chown=node:node /app /app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/ || exit 1
CMD ["pnpm", "--filter", "@uef-planner/web", "start"]
