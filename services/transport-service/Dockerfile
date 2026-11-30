FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app/node_modules ./node_modules
COPY src/ ./src/
# Le vocabulaire v4, dont le transport dérive le sien (v5).
COPY contextes/ ./contextes/
USER appuser
EXPOSE 3007
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3007/api/transport/health || exit 1
CMD ["node", "src/app.js"]
