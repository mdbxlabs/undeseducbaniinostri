---

name: reteta-sursa-cazuta
description: Rețetă pentru o problemă `date-automat` (publicarea automată a unui instantaneu a fost oprită de porți). Află ce poartă a blocat și pregătește corecția în cod.
---

# Rețetă: publicarea automată a unui instantaneu a fost oprită

Problema conține clasificarea de risc (`nivel`, `motive`) și coada jurnalului. Citește
`docs/PRINCIPII.md` și `tools/revizie/clasifica.mjs` ca să înțelegi ce poartă a blocat.

## Pașii

1. Identifică poarta: instantaneu gol, contract de date (`pnpm --filter @udbn/web test`),
   clasificare „blocat”, ori o sursă căzută (o chitanță `eroare`, nu zero).
2. O sursă căzută sau blocată din rețea **nu e o eroare de cod**: nu o repara cu valori
   inventate sau cu 0. Descrie în `REZULTAT.md` ce s-a întâmplat și lasă omul să decidă.
3. Dacă e o eroare de cod (parser, schemă, unitate), reproduc-o într-un test sintetic,
   corectează-o în `etl/` sau `apps/web/src/lib/`, apoi rulează testele ETL din `etl/`
   (`uv run pytest`, `uv run ruff check .`, `uv run ruff format --check .`).
4. Scrie `REZULTAT.md` (în dosarul de lucru, nu în depozit): cauza, schimbarea, ce ai rulat.

## Interdicții

Aceleași ca în `reteta-verificare-surse`: niciun `verifiedAt`/`verifiedBy`, niciun `/aproba`,
nimic în `.github/`, `infra/`, `.claude/`; fără rețea; fără ocolirea blocajelor.
