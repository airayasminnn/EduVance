# Multi-stage Dockerfile untuk Frontend React LMS
# (Bila dipanggil dari direktori frontend maupun root)
FROM node:20-alpine AS build

WORKDIR /app

# Salin manifest dependencies dari parent atau current dir
COPY package*.json ./
COPY bun.lock* ./

RUN npm install --legacy-peer-deps

COPY . .

RUN npm run build

# Web server Nginx Alpine
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
