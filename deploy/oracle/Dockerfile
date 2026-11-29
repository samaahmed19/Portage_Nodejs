# Smart Portage API image (works on ARM64 such as Oracle Ampere, and on x86).
# Build context: the repo root (see docker-compose.yml). Only pure-JS packages, no native builds.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN npm run build

FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/dist ./dist
# Applied at start from ./migrations (relative to /app), after waiting for Postgres.
COPY migrations ./migrations
RUN mkdir -p /app/uploads /app/seed-private && chown -R node:node /app/uploads
USER node
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/health >/dev/null || exit 1
CMD ["node", "dist/main.js"]
