FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

FROM node:18-alpine AS production

RUN apk add --no-cache curl dumb-init
RUN addgroup -g 1001 -S nodejs && adduser -S arbitrage -u 1001

WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY --chown=arbitrage:nodejs . .

RUN mkdir -p logs && chown -R arbitrage:nodejs logs

USER arbitrage
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/health || exit 1

ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "src/server.js"]
