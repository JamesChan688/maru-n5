FROM node:24-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts
COPY server.js login.html ./
COPY game ./game
USER node
EXPOSE 8080
CMD ["node","server.js"]
