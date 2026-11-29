FROM node:20-alpine AS frontend-builder

COPY ./Frontend /app

WORKDIR /app

RUN npm install && npm run build

#build backend image

FROM node:20-alpine 
COPY ./Backend /app
WORKDIR /app
RUN npm install

COPY --from=frontend-builder /app/dist /app/public

CMD ["node", "server.js"]