# syntax=docker/dockerfile:1.4

# =============================================================================
# Stage 1: Base image with pnpm via corepack
# =============================================================================
FROM node:20-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@latest --activate
WORKDIR /app

# =============================================================================
# Stage 2: Install ALL dependencies (for building)
# =============================================================================
FROM base AS deps
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json tsconfig.base.json ./
COPY packages/core/package.json ./packages/core/
COPY packages/db/package.json ./packages/db/
COPY packages/twitter/package.json ./packages/twitter/
COPY packages/ai/package.json ./packages/ai/
COPY packages/research/package.json ./packages/research/
COPY packages/scheduler/package.json ./packages/scheduler/
COPY packages/api/package.json ./packages/api/
COPY packages/tui/package.json ./packages/tui/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile

# =============================================================================
# Stage 3: Build TypeScript
# =============================================================================
FROM deps AS builder
COPY . .
RUN pnpm --filter "./packages/**" run build

# =============================================================================
# Stage 4: Deploy TUI package with production deps only
# =============================================================================
FROM base AS production
ENV NODE_ENV=production
RUN addgroup --system --gid 1001 appgroup && \
    adduser --system --uid 1001 --ingroup appgroup appuser

# Use pnpm deploy to extract only what the tui package needs
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm deploy --filter @poxter/tui --prod /deploy 2>/dev/null || true

WORKDIR /app

# Copy deployed artifacts
COPY --from=builder /deploy ./ 2>/dev/null || true

# Fallback: copy manually if pnpm deploy doesn't work with all workspace refs
COPY --from=builder /app/packages/tui/dist ./packages/tui/dist
COPY --from=builder /app/packages/tui/package.json ./packages/tui/
COPY --from=builder /app/packages/core/dist ./packages/core/dist
COPY --from=builder /app/packages/core/package.json ./packages/core/
COPY --from=builder /app/packages/db/dist ./packages/db/dist
COPY --from=builder /app/packages/db/package.json ./packages/db/
COPY --from=builder /app/packages/twitter/dist ./packages/twitter/dist
COPY --from=builder /app/packages/twitter/package.json ./packages/twitter/
COPY --from=builder /app/packages/ai/dist ./packages/ai/dist
COPY --from=builder /app/packages/ai/package.json ./packages/ai/
COPY --from=builder /app/packages/research/dist ./packages/research/dist
COPY --from=builder /app/packages/research/package.json ./packages/research/
COPY --from=builder /app/packages/scheduler/dist ./packages/scheduler/dist
COPY --from=builder /app/packages/scheduler/package.json ./packages/scheduler/
COPY --from=builder /app/packages/api/dist ./packages/api/dist
COPY --from=builder /app/packages/api/package.json ./packages/api/
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/prisma ./prisma

# Create data directory for SQLite
RUN mkdir -p /app/data /app/logs && \
    chown -R appuser:appgroup /app/data /app/logs

USER appuser

CMD ["node", "packages/tui/dist/index.js"]
