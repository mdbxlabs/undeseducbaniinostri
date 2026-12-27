# syntax=docker/dockerfile:1
# Imaginea site-ului: Node 22, server Nitro autonom (.output), utilizator fără privilegii.

FROM node:22-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json apps/web/
COPY packages/registry/package.json packages/registry/
RUN pnpm install --frozen-lockfile
COPY . .
# Opțiuni de build (Dokploy: „Build Args”). VITE_PREVIEW=1 arată și datele încă
# neverificate, cu banda „Previzualizare”; pentru publicul larg rămâne gol.
ARG VITE_PREVIEW=""
# Identitatea titularului, afișată în /despre, /confidentialitate și /termeni.
ARG VITE_TITULAR_NUME=""
ARG VITE_TITULAR_FORMA=""
ARG VITE_TITULAR_ADRESA=""
ARG VITE_CONTACT_EMAIL=""
ENV VITE_PREVIEW=$VITE_PREVIEW \
    VITE_TITULAR_NUME=$VITE_TITULAR_NUME \
    VITE_TITULAR_FORMA=$VITE_TITULAR_FORMA \
    VITE_TITULAR_ADRESA=$VITE_TITULAR_ADRESA \
    VITE_CONTACT_EMAIL=$VITE_CONTACT_EMAIL
RUN pnpm --filter @udbn/web build

FROM node:22-slim AS runtime
ENV NODE_ENV=production \
    PORT=3000 \
    HOST=0.0.0.0 \
    ASSISTANT_QUOTA_FILE=/data/asistent-cota.json \
    DATA_DIR=/app/data \
    DATA_REFRESH_URL=https://raw.githubusercontent.com/mdbxlabs/undeseducbaniinostri/main/apps/web/src/data
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.output ./.output
# Instantaneele din imagine; cele noi se descarcă din ramura principală (lib/snapshot.ts).
COPY --from=build /app/apps/web/src/data ./data
# /data: contoarele zilnice ale asistentului. Montează aici un volum ca să treacă de un deploy.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# Serverul păstrează în memorie instantaneele citite. Fără plafon, V8 adună gunoiul târziu și
# procesul trece de 800 MB după câteva zeci de pagini; cu heap de 512 MB rămâne sub 700 MB.
CMD ["node", "--max-old-space-size=512", ".output/server/index.mjs"]
