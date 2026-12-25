# ============================================================================
# Stage 1 — build web (Vite)
# ============================================================================
FROM node:20-slim AS web-build

WORKDIR /app

# Copy manifests for workspace resolution
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/

RUN npm ci --include=dev

# Copy sources needed to build web
COPY tsconfig.json ./
COPY packages/shared packages/shared
COPY apps/web apps/web

RUN npm run build -w apps/web

# ============================================================================
# Stage 2 — runtime (Node + Python for parser)
# ============================================================================
FROM node:20-slim AS runtime

# Install Python 3 + pip for the teams_parser.py script (spawned by backend cron)
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 \
    python3-pip \
    python3-venv \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Production dependencies only. tsx runs the TypeScript server directly
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/
COPY apps/server/package.json apps/server/
COPY packages/shared/package.json packages/shared/
RUN npm ci --omit=dev

# Python deps for parser (in a venv to avoid PEP 668 externally-managed-environment error)
COPY apps/parser/requirements.txt apps/parser/requirements.txt
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install --no-cache-dir -r apps/parser/requirements.txt

# Source code
COPY tsconfig.json ./
COPY packages/shared packages/shared
COPY apps/parser apps/parser
COPY apps/server apps/server

# Bring built web assets from stage 1
COPY --from=web-build /app/apps/web/dist apps/web/dist

ENV NODE_ENV=production
ENV PORT=8080
ENV PYTHON_BIN=/opt/venv/bin/python3
EXPOSE 8080

WORKDIR /app/apps/server
CMD ["npm", "run", "start"]
