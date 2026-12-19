# ── Kirayanama — one container = website + API ───────────────────────────
# Works with zero settings: without MONGO_URI it runs the demo (built-in
# in-memory MongoDB), with MONGO_URI it keeps real data. See server/src/autostart.js
FROM node:22-bookworm-slim

# libcurl + openssl are needed by the MongoDB binary used in demo mode
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates libcurl4 openssl \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install dependencies first (cached between deploys)
COPY client/package*.json client/
COPY server/package*.json server/
RUN cd client && npm ci --include=dev --no-audit --no-fund \
 && cd ../server && npm ci --include=dev --no-audit --no-fund

# Build the website
COPY . .
RUN cd client && npm run build \
 && mkdir -p /app/server/src/uploads/receipts

ENV NODE_ENV=production
WORKDIR /app/server
EXPOSE 10000
CMD ["node", "src/autostart.js"]
