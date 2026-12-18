# Arhitectura

```text
surse oficiale ──► etl/ (Python, GitHub Actions) ──► instantaneu JSON ──► clasificarea de risc ──► main
                        │                                                     │
                        ▼                                                     ▼
                ramura `date`: chitanțe, jurnale,                imaginea site-ului (ghcr.io) ──► Dokploy
                fișiere originale, rapoarte de verificare                                          │
                                                                                                   ▼
packages/registry/sources.json ── citit de ETL (Pydantic) și de site (Zod)            apps/web ──► cititor
                                                                                       /api/mcp, /api/date
```

## Componente

- **`packages/registry`**: registrul surselor, un singur fișier JSON validat cu aceleași reguli în
  TypeScript și în Python (id-uri unice; o sursă `activ` are `verifiedAt`).
- **`etl/`**: un modul pe sursă, care descarcă (`Ledger.fetch`), citește, verifică și scrie un
  instantaneu JSON determinist. Fiecare fișier descărcat primește o chitanță și un nume după
  hash-ul SHA-256. Verificatorul automat al surselor e în `etl/src/udbn_etl/verificare/`.
- **`apps/web`**: TanStack Start (randare pe server), Router cu rute și parametri de căutare
  validați cu Zod, Query pentru date, Table v9, Base UI, Tailwind v4, Paraglide pentru texte
  (doar română). Paginile citesc datele prin `createServerFn`, deci sursa lor se poate schimba
  fără să atingem paginile. TanStack DB servește doar căutarea și filtrele live din browser.
- **`tools/`**: prerevizia datelor și clasificarea de risc (`revizie/`), notele despre licențe
  (`note-terte/`), poarta agenților (`agenti/`), paznicul surselor (`paznic/`).

## Fluxul datelor

1. Un workflow `etl-*.yml` descarcă sursa oficială și scrie chitanțele (adresă, dată, SHA-256,
   licență) în `receipts.jsonl`. Chitanțele, jurnalul și fișierele originale sub 50 MB se publică
   pe ramura `date`, în `surse/<sursă>/`.
2. Instantaneul compact pentru site (`apps/web/src/data/*.json`) trece prin clasificarea de risc
   ([VERIFICARE.md](VERIFICARE.md)): verde se publică pe `main`, risc așteaptă `/aproba` într-un
   PR, blocat deschide o problemă.
3. Site-ul arată cifrele unei surse doar dacă sursa e `activ`.
4. Fiecare commit pe `main` produce imaginea Docker; Dokploy o pornește pe serverul din România
   ([HOSTING.md](HOSTING.md)).

Unele site-uri guvernamentale refuză conexiunile din centre de date străine (data.gov.ro,
legislatie.just.ro, cdep.ro). Nu ocolim aceste blocări: ETL-urile lor rulează pe runner-ul din
România.

Limita actuală: ETL-urile TED, Senat, voturi, carburanți, alegeri și presă nu publică fișierele
originale pe ramura `date`; TED, Senatul și alegerile le păstrează 90 de zile ca artefacte ale
rulării. Direcția pentru arhiva pe termen lung este în [PERFORMANTA.md](PERFORMANTA.md).

## De ce aceste alegeri

- **TanStack Start**: tipuri de la rută la server, fără legare de un furnizor de găzduire.
- **Fără server de bază de date**: site-ul citește instantanee JSON, revizuibile într-un PR, iar
  ETL-ul lucrează în loturi. Pentru seturile mari direcția este Parquet interogat cu DuckDB.
- **Python pentru ETL**: cele mai bune unelte pentru Excel, PDF și HTML în română.

## Navigarea

Sursa unică: `apps/web/src/lib/site-navigation.ts`. Din ea ies meniul de sus, bara secțiunii,
meniul de pe telefon, paginile de prezentare ale secțiunilor și `/harta`. Testul
`site-navigation.test.ts` verifică următoarele:

- orice pagină statică din `sitemap.xml` apare în meniu, și invers;
- o pagină aparține unei singure secțiuni;
- fișele de detaliu (`/localitati/$id`, `/institutii/$cui`, `/firme/$cui`) aparțin secțiunii părinte.

O pagină nouă intră într-o secțiune, primește o frază în `navn_*` (`messages/ro.json`) și apare
în `sitemap.xml` și în lista din `e2e/pagini.spec.ts`.
