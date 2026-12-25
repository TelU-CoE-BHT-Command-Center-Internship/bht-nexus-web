# syntax=docker/dockerfile:1

FROM docker.io/library/node:24.18.0-slim AS scaffold
WORKDIR /app
COPY package.json package-lock.json .npmrc ./

FROM scaffold AS deps
RUN npm ci

FROM scaffold AS builder

ARG NEXT_PUBLIC_API_BASE_URL=http://localhost:3000/api
ARG API_PROXY_TARGET=
ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV API_PROXY_TARGET=$API_PROXY_TARGET

COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM gcr.io/distroless/nodejs24-debian12:nonroot AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV API_INTERNAL_BASE_URL=http://app:3000/api
ENV API_PROXY_TARGET=$API_PROXY_TARGET

COPY --from=builder --chown=nonroot:nonroot /app/.next/standalone ./
COPY --from=builder --chown=nonroot:nonroot /app/.next/static ./.next/static

USER nonroot

EXPOSE 3000

# No HEALTHCHECK here - Podman's default OCI build
# format silently ignores this instruction, the real healthcheck belongs in
# whichever compose file runs this image, not in the image itself.

CMD ["server.js"]
