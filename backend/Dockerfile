FROM node:24-bookworm-slim
WORKDIR /srv
COPY package*.json ./
RUN npm ci --omit=dev
COPY config ./config
COPY controllers ./controllers
COPY models ./models
COPY routes ./routes
COPY middleware ./middleware
COPY services ./services
COPY sockets ./sockets
COPY game ./game
COPY utils ./utils
COPY validators ./validators
COPY lib ./lib
COPY server.js privacy.html ./
ENV PORT=8080 NODE_ENV=production
EXPOSE 8080
USER node
CMD ["node","server.js"]
