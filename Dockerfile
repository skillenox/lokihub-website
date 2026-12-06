# Stage 1: Build the Vite application
FROM node:20-alpine AS builder

WORKDIR /app

# Build deps needed for better-sqlite3 native compilation
RUN apk add --no-cache python3 make g++

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .
RUN npm run build

# Stage 2: Run the Express server + static files
FROM node:20-alpine

WORKDIR /app

# Instalar build deps para better-sqlite3 (compilación nativa)
RUN apk add --no-cache python3 make g++

# copiamos solo lo necesario pa' correr
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev

# Limpiar build deps para mantener imagen pequeña
RUN apk del python3 make g++

COPY server.cjs db.cjs auth.cjs api.cjs ./
COPY --from=builder /app/dist ./dist

# la key se inyecta por env, no va acá
ENV PORT=3000
EXPOSE 3000

# Volumen para persistir la DB SQLite
VOLUME ["/app/data"]

CMD ["node", "server.cjs"]
