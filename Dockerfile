FROM node:24-alpine
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm prune --omit=dev && mkdir /data && chown -R node:node /data .next
# GITDRIVE_DOCKER makes the update notice show the Docker command.
ENV NODE_ENV=production DATA_DIR=/data GITDRIVE_DOCKER=1
USER node
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]
