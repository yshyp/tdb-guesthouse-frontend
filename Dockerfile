# syntax=docker/dockerfile:1

# 1. Build the static site.
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Optional: VITE_MOCK_FAILURE_RATE=0 for a demo that never fails. Empty keeps the 20% default.
ARG VITE_MOCK_FAILURE_RATE=""
ENV VITE_MOCK_FAILURE_RATE=$VITE_MOCK_FAILURE_RATE
RUN npm run build

# 2. Serve it with nginx, running as a non-root user on port 8080.
FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
