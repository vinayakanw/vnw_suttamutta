# Build from the repository root:  docker build -f apps/api/Dockerfile -t suttamutta-api .
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY apps/api/package.json ./apps/api/
RUN cd apps/api && npm install --omit=dev --no-audit --no-fund
COPY apps/api ./apps/api
COPY data ./data
USER node
WORKDIR /app/apps/api
EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://localhost:5000/healthz || exit 1
CMD ["node", "src/index.js"]
