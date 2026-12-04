# Steg 1: bygg React-appen med Node
FROM node:22-alpine AS build

WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .

# Vite bakar in API-URL:en vid byggtid. I Docker går anropen via nginx-proxyn (/api).
ARG VITE_API_URL=/api
ENV VITE_API_URL=${VITE_API_URL}
RUN npm run build

# Steg 2: servera de statiska filerna med nginx (liten image, ingen Node i produktion)
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
