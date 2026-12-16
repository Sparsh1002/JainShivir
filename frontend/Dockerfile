FROM node:24-bookworm-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .

ARG NEXT_PUBLIC_API_ORIGIN=http://127.0.0.1:4000
ENV NEXT_PUBLIC_API_ORIGIN=${NEXT_PUBLIC_API_ORIGIN} NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM nginx:stable-alpine AS runtime
COPY --from=build /app/out/ /usr/share/nginx/html/
EXPOSE 80
