FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY apps/mobile/package.json apps/mobile/package.json
COPY apps/desktop/package.json apps/desktop/package.json
RUN npm ci --workspace @aaocollege/web --include-workspace-root=false --no-audit --no-fund
COPY apps/web/ apps/web/
RUN npm run build --workspace @aaocollege/web

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production PORT=3000 HOSTNAME=0.0.0.0
RUN addgroup --system --gid 10001 platform && adduser --system --uid 10001 --ingroup platform platform
COPY --from=builder --chown=platform:platform /app/apps/web/.next/standalone ./
COPY --from=builder --chown=platform:platform /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=builder --chown=platform:platform /app/apps/web/public ./apps/web/public
USER platform
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
