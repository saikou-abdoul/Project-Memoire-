FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

FROM node:20-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup
COPY --from=builder /app/node_modules ./node_modules
COPY src/ ./src/
# Les vocabulaires publiés, dont la mairie dérive le sien (v3).
COPY contextes/ ./contextes/
USER appuser
EXPOSE 3006
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:3006/api/mairie/health || exit 1
CMD ["node", "src/app.js"]
