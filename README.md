# lokihub-website

PakoCoin (lokicoin) y el Caddyfile que enruta pako.lol: app web con chat de IA, cuentas y monedas, más el proxy inverso de las demás apps.

**En vivo:** https://pako.lol/coin

## Stack

React + TypeScript + Vite + Tailwind · Express + better-sqlite3 · JWT · Caddy · Docker

## Cómo correrlo

```bash
cp .env.example .env     # y rellena los valores
docker compose up -d --build
```
Crea la red `lokihub-website_lokicoin-net`, que usan las demás apps de pako.lol. Desarrollo del frontend: `npm install && npm run dev`.

## Variables de entorno

Ver `.env.example` (solo nombres y valores de ejemplo): `JWT_SECRET`, `DEEPRELAY_API_KEY`, `DEEPSEEK_API_KEY`.

## Notas

`JWT_SECRET` es obligatorio: `auth.cjs` ya no trae un valor por defecto y el servidor no arranca sin él. El `Caddyfile` es el de producción con las apps públicas (se quitaron bloques de servicios privados); cambia dominios y correo antes de usarlo. La base SQLite vive en un volumen Docker.

Proyecto personal de [@skillenox](https://github.com/skillenox), parte de [pako.lol](https://pako.lol). Sin licencia explícita por ahora: todos los derechos reservados.
