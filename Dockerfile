# syntax=docker/dockerfile:1.7

# Happy Home — multi-arch (linux/arm64, linux/amd64) production image.
# Debian bookworm (not Alpine) for reliable better-sqlite3 native builds.
# Do not copy host node_modules into the image.

ARG NODE_VERSION=22.14.0

FROM node:${NODE_VERSION}-bookworm-slim AS deps
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci

FROM node:${NODE_VERSION}-bookworm-slim AS prod-deps
WORKDIR /app
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 make g++ \
  && rm -rf /var/lib/apt/lists/*
COPY package.json package-lock.json ./
RUN npm ci --omit=dev \
  && npm rebuild better-sqlite3

FROM node:${NODE_VERSION}-bookworm-slim AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV DATABASE_URL=/app/data/happy-house.db
ENV AUTH_SECRET=build-time-placeholder-not-used
RUN npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HH_SERVICE=web
ENV DATABASE_URL=/app/data/happy-house.db
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates curl tini \
  && rm -rf /var/lib/apt/lists/* \
  && groupadd --system --gid 1001 happyhouse \
  && useradd --system --uid 1001 --gid happyhouse --home-dir /app --shell /usr/sbin/nologin happyhouse

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/tsconfig.json ./tsconfig.json
COPY --from=builder /app/src ./src
COPY --from=builder /app/scripts ./scripts
COPY --from=builder /app/bot ./bot
COPY docker/entrypoint.sh /app/entrypoint.sh

RUN chmod +x /app/entrypoint.sh \
  && mkdir -p /app/data /app/backups \
  && chown -R happyhouse:happyhouse /app

# Entrypoint starts as root so it can chown mounted volumes, then drops to uid 1001.
USER root
EXPOSE 3000

# Healthcheck is overridden per-service in compose (web only serves HTTP).
ENTRYPOINT ["/usr/bin/tini", "--", "/app/entrypoint.sh"]
