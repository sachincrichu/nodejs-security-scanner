FROM node:18-alpine

RUN apk add --no-cache nmap nmap-scripts bash

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install --production

COPY . .

EXPOSE 4000

CMD ["node", "src/index.js"]