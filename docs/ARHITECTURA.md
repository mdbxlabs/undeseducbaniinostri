# Arhitectură

```text
surse oficiale ──► etl/ (Python) ──► Postgres ──► apps/web (TanStack Start) ──► cititor
                     │                   ▲               │
                     ▼                   │               └─► /api/* (JSON) și, curând, MCP
              data/raw/<sursă>/<sha256>  └── packages/db (schema Drizzle, migrații)

packages/registry/sources.json ── citit de ETL (Pydantic) și de site (Zod)
```

## Componente

- **`packages/registry`**: registrul surselor. Un singur fișier JSON, validat la
  încărcare în TypeScript și în Python cu aceleași reguli (id-uri unice; o sursă
  `activ` trebuie să aibă `verifiedAt`).
- **`packages/db`**: schema Postgres în Drizzle. Migrațiile SQL din `drizzle/` sunt
  aplicate atât de testele TypeScript, cât și de cele Python, deci ambele lumi lucrează
  pe aceeași schemă. CI pică dacă schema se schimbă fără migrație.
- **`etl/`**: fiecare sursă are un modul care descarcă (`Ledger.fetch`), parsează,
  verifică și încarcă idempotent (`on conflict do update`). Fișierele brute se
  păstrează după hash, deci orice cifră poate fi urmărită până la fișierul exact.
- **`apps/web`**: TanStack Start (SSR), Router cu rute tipizate și parametri de căutare
  validați cu Zod, Query pentru date, Table v9 pentru tabele, Tailwind v4, Paraglide
  pentru română/engleză (`/` și `/en/`). Citirile trec prin funcții de server
  (`createServerFn`), astfel încât sursa datelor (JSON azi, Postgres mâine) se poate
  schimba fără să atingem paginile.

## De ce aceste alegeri

- **TanStack Start**: tipuri de la rută la server, fără legare de un furnizor de
  hosting (Nitro: Node, Cloudflare, Vercel, Netlify).
- **Postgres**: un singur sistem pentru date, hărți (PostGIS) și căutare semantică
  (pgvector) când vom avea legile.
- **Python pentru ETL**: cele mai bune unelte pentru PDF, Excel și OCR în română.
- **TanStack DB** (release candidate, versiune fixată) pentru căutare și filtre live în browser,
  în insule client; nu are SSR, deci conținutul și cifrele rămân redate pe server.

## Ce urmează

Planul pe faze este în [PLAN.md](PLAN.md).

## Fluxul datelor reale

1. Un workflow ETL (GitHub Actions) descarcă sursa oficială; fiecare fișier primește
   o chitanță (adresă, dată, SHA-256, licență) în `receipts.jsonl`.
2. Fișierele brute și chitanțele se publică pe ramura `date` (istoric separat de cod).
3. Instantaneul compact pentru site (`apps/web/src/data/*.json`) se propune printr-un
   PR; CI-ul îl validează, un om îl acceptă.
4. Site-ul arată cifrele public doar dacă sursa e `activ` (verificată de un om).

Unele site-uri guvernamentale refuză conexiunile din centre de date străine
(data.gov.ro, legislatie.just.ro, cdep.ro). Nu ocolim aceste blocări: pentru ele
e nevoie de un runner în România sau de acordul instituției.
