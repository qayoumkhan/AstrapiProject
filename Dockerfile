FROM node:18-alpine

WORKDIR /app

COPY package*.json ./

# Install Python and build tools for native modules
RUN apk add --no-cache python3 make g++

RUN npm install

COPY . .
