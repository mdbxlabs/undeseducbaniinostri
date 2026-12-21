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
  Tabelele folosesc componentele din `src/components/ui/table.tsx`; starea de previzualizare și
  verificarea unei surse vin dintr-un singur loc, `src/lib/preview.ts`.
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
4. Fiecare commit pe `main` produce imaginea Docker, pe care serverul o descarcă și o pornește
   (vezi „Rulare și publicare”).

Unele site-uri guvernamentale refuză conexiunile din centre de date străine (data.gov.ro,
legislatie.just.ro, cdep.ro). Nu ocolim aceste blocări: ETL-urile lor rulează pe runner-ul din
România.

## Arhiva

- **Fișierele originale**: fiecare workflow ETL rulează `udbn-etl arhiva --originale`, care
  copiază fișierele din `etl/data/raw/` într-un spațiu de stocare S3, sub
  `originale/<sursă>/<sha256>.<ext>`. Încărcarea e idempotentă și verifică hash-ul conținutului;
  un fișier alterat oprește arhivarea, dar nu publicarea datelor.
- **Tabelele Parquet**: workflow-ul „Arhiva Parquet” rulează `udbn-etl parquet` la fiecare
  schimbare a instantaneelor: 21 de tabele (ZSTD, `DECIMAL` pentru sume, `NULL` păstrat) și un
  `manifest.json` cu hash-ul fiecărui fișier și proveniența lui. Rezultatul rămâne 90 de zile ca
  artefact și, cu stocarea configurată, se copiază sub `parquet/<data>-<commit>/`.
- **Configurația** e opțională: secretele `ARHIVA_S3_ENDPOINT`, `ARHIVA_S3_BUCKET`,
  `ARHIVA_S3_KEY_ID`, `ARHIVA_S3_SECRET` (și, la nevoie, `ARHIVA_S3_REGION`). Fără ele, pașii de
  arhivare nu fac nimic și spun asta în jurnal.

## De ce aceste alegeri

- **TanStack Start**: tipuri de la rută la server, fără legare de un furnizor de găzduire.
- **Fără server de bază de date**: site-ul citește instantanee JSON, revizuibile într-un PR, iar
  ETL-ul lucrează în loturi. Pentru seturile mari direcția este Parquet interogat cu DuckDB.
- **Python pentru ETL**: cele mai bune unelte pentru Excel, PDF și HTML în română.

## Rulare și publicare

Imaginea `ghcr.io/mdbxlabs/undeseducbaniinostri:main` se construiește pe runner-ele GitHub
(`imagine.yml`) și pornește un server Node pe portul 3000. `/api/health` răspunde `ok`.

| Variabilă de mediu (server)   | Rol                                                   |
| ----------------------------- | ----------------------------------------------------- |
| `NODE_ENV=production`         | obligatoriu în producție                              |
| `ANTHROPIC_API_KEY` și altele | asistentul Ban, opțional ([ASISTENT.md](ASISTENT.md)) |
| `CACHE_RASPUNSURI=0`          | oprește cache-ul de răspunsuri                        |

Un volum pe `/data` păstrează contoarele zilnice ale asistentului.

Opțiunile de build se setează în GitHub → Settings → Variables → Actions. Nu sunt secrete: ajung
în JavaScript-ul public.

| Variabilă de build    | Rol                                                                            |
| --------------------- | ------------------------------------------------------------------------------ |
| `VITE_PREVIEW`        | `1` arată și sursele neverificate, cu banda „Previzualizare”; gol în producție |
| `VITE_TITULAR_NUME`   | titularul site-ului, afișat pe `/confidentialitate`                            |
| `VITE_TITULAR_FORMA`  | forma de organizare a titularului                                              |
| `VITE_TITULAR_ADRESA` | adresa poștală, facultativă                                                    |
| `VITE_CONTACT_EMAIL`  | adresa de contact pentru date personale și cereri private                      |

Secretul `DOKPLOY_DEPLOY_URL`, dacă există, pornește imaginea nouă pe server după fiecare build.

Sursele care răspund doar din România rulează pe un runner GitHub propriu, instalat cu
`infra/runner-ro/setup.sh`. Depozitul fiind public, workflow-urile acelui runner pornesc doar
programat sau manual, niciodată pe o cerere de modificare.

## Navigarea

Sursa unică: `apps/web/src/lib/site-navigation.ts`. Din ea ies meniul de sus, bara secțiunii,
meniul de pe telefon, paginile de prezentare ale secțiunilor și `/harta`. Testul
`site-navigation.test.ts` verifică următoarele:

- orice pagină statică din `sitemap.xml` apare în meniu, și invers;
- o pagină aparține unei singure secțiuni;
- fișele de detaliu (`/localitati/$id`, `/institutii/$cui`, `/firme/$cui`) aparțin secțiunii părinte.

O pagină nouă intră într-o secțiune, primește o frază în `navn_*` (`messages/ro.json`) și apare
în `sitemap.xml` și în lista din `e2e/pagini.spec.ts`.
