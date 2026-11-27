# syntax=docker/dockerfile:1

# deps: install dependencies
FROM node:24-alpine AS deps
WORKDIR /app
RUN corepack enable pnpm
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

# builder: build the Next.js app
FROM node:24-alpine AS builder
WORKDIR /app
RUN corepack enable pnpm
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# SKIP_ENV_VALIDATION lets the build run without runtime secrets (DATABASE_URL, etc.)
ENV SKIP_ENV_VALIDATION=true
RUN pnpm build

# production: minimal image with standalone output
FROM node:24-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0

# the node:alpine image ships with a non-root `node` user — use it.
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# [ai]
COPY --from=builder --chown=node:node /app/prompts ./prompts
# [/ai]

USER node
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
	CMD wget -q -O /dev/null http://127.0.0.1:3000/livez || exit 1

CMD ["node", "server.js"]
