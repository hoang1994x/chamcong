# syntax=docker/dockerfile:1

FROM node:22-alpine AS builder

WORKDIR /app

# Install backend dependencies (and run postinstall patch for node-zklib)
COPY package.json package-lock.json ./
COPY tools/patch-node-zklib-timeout.mjs ./tools/patch-node-zklib-timeout.mjs
RUN npm ci

# Install frontend dependencies
COPY frontend/package.json frontend/package-lock.json ./frontend/
RUN npm --prefix frontend ci

# Copy source and build frontend + backend
COPY tsconfig.json tsconfig.build.json ./
COPY frontend ./frontend
COPY src ./src
RUN npm run build

# Keep only production dependencies for runtime image
RUN npm prune --omit=dev

FROM node:22-alpine AS runner

RUN apk add --no-cache tzdata

WORKDIR /app

ENV NODE_ENV=production
ENV TZ=Asia/Ho_Chi_Minh
ENV PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/public ./public
COPY tools ./tools
COPY init-payroll-db.js ./init-payroll-db.js
COPY scripts ./scripts

RUN mkdir -p /app/data

EXPOSE 3000

CMD ["node", "dist/main.js"]
