# Imagem do servidor de Runavar. Construa a partir da raiz do repositório:
#   docker build -f deploy/docker/Dockerfile -t runavar .
FROM node:22-alpine
WORKDIR /app
COPY package.json build.js ./
COPY shared ./shared
COPY client ./client
COPY server ./server
COPY site ./site
COPY assets ./assets
RUN node build.js && mkdir -p /data && chown -R node:node /data
USER node
ENV RUNAVAR_DATA=/data PORT=7171 HOST=0.0.0.0
EXPOSE 7171
VOLUME ["/data"]
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:7171/health || exit 1
CMD ["node", "server/server.js"]
