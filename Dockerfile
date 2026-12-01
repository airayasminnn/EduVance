# Multi-stage Dockerfile untuk Frontend React LMS
FROM node:20-alpine AS build

WORKDIR /app

# Salin manifest dependencies
COPY package*.json ./
COPY bun.lock* ./

# Install dependencies (legacy-peer-deps untuk kompatibilitas paket)
RUN npm install --legacy-peer-deps

# Salin seluruh file kode sumber
COPY . .

# Build aplikasi React dengan Vite
RUN npm run build

# Stage 2: Web Server Production Nginx Alpine
FROM nginx:alpine

# Salin hasil kompilasi dari stage build
COPY --from=build /app/dist /usr/share/nginx/html

# Salin konfigurasi Nginx untuk SPA dan reverse proxy ke Golang
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
