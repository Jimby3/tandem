FROM node:22-alpine

WORKDIR /app

# Install Docker and docker-compose
RUN apk add --no-cache docker docker-compose bash

COPY package.json package-lock.json* ./

RUN npm ci --omit=dev

COPY . .

EXPOSE 5000

CMD ["node", "src/app.js"]
