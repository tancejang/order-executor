# syntax=docker/dockerfile:1.7
ARG NODE_VERSION=20-alpine

# 1) Install all deps (including dev) for building
FROM node:${NODE_VERSION} AS deps
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci

# 2) Build TypeScript -> dist/
FROM node:${NODE_VERSION} AS build
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npx tsc -p tsconfig.json

# 3) Install only production deps
FROM node:${NODE_VERSION} AS prod-deps
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev

# 4) Runtime image
FROM node:${NODE_VERSION}
ENV NODE_ENV=production
WORKDIR /app

RUN addgroup -g 1001 nodejs \
 && adduser -D -G nodejs -u 1001 nodeuser

# Copy required files
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package*.json ./

USER nodeuser
CMD ["node", "dist/index.js"]
