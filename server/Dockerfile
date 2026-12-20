FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production

COPY package*.json ./
RUN npm ci --omit=dev

COPY . .
# Uploads volume is owned by the unprivileged "node" user, so the API can write but not run as root.
RUN mkdir -p /app/uploads && chown -R node:node /app
USER node

EXPOSE 8800
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://localhost:8800/api/health >/dev/null 2>&1 || exit 1

CMD ["node", "index.js"]
