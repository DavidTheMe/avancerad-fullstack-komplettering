FROM node:22-alpine

WORKDIR /app

# Kopiera bara package-filerna först => Docker cachar npm ci-lagret
# så länge beroendena inte ändras (snabbare byggen).
COPY package*.json ./
RUN npm ci --omit=dev

COPY . .

ENV NODE_ENV=production
ENV PORT=3000
EXPOSE 3000

# Docker kontrollerar själv att API:et lever via /health.
# 127.0.0.1 istället för localhost: i Alpine pekar localhost på IPv6 (::1),
# men servern lyssnar på IPv4 (0.0.0.0) => "Connection refused".
HEALTHCHECK --interval=10s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1

# Kör som icke-root-användare (säkerhet)
USER node

CMD ["node", "index.js"]
