FROM node:24-bookworm-slim AS frontend-build
WORKDIR /app
COPY frontend/package*.json frontend/
RUN npm --prefix frontend ci --no-audit --no-fund
COPY core core
COPY frontend frontend
RUN npm --prefix frontend run build

FROM node:24-bookworm-slim AS api
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json ./
COPY backend/package*.json backend/
COPY backend/prisma backend/prisma
RUN npm --prefix backend install --no-audit --no-fund
COPY core core
COPY backend backend
RUN npm --prefix backend run build
WORKDIR /app/backend
CMD ["sh", "-c", "npm run migrate && node dist/backend/src/main.js"]

FROM nginx:stable-alpine AS web
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=frontend-build /app/frontend/dist /usr/share/nginx/html
