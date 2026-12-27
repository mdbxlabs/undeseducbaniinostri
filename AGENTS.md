# Instrucțiuni pentru agenți și contributori

Proiect: site civic despre banii publici și legile României. Citește
`docs/PRINCIPII.md` înainte de orice schimbare de date sau de interfață.

## Comenzi

- `pnpm verify`: lint (Biome) + cod nefolosit (knip) + tipuri (tsc) + teste (Vitest) + build. Trebuie să treacă.
- `cd etl && uv run pytest && uv run ruff check . && uv run ruff format --check .`

## Reguli care nu se negociază

- Nu inventa date. Fixture-urile sunt sintetice, construite în teste, marcate ca atare.
- Bani: `Decimal` în Python, `DECIMAL` în SQL și Parquet, string în JSON și TypeScript. Niciodată float.
- `NULL` ≠ 0. Măsuri contabile diferite (coloana `measure`) nu se adună.
- Orice fapt are `fetch_id`. O sursă căzută produce o chitanță `eroare`, nu zero.
- O sursă trece în `activ` doar cu `verifiedAt`: de la un om (`verifiedBy: "om"`) sau de la
  verificatorul automat cu punctaj, numai pe nivelul verde (`verifiedBy: "automat"`). Vezi `docs/VERIFICARE.md`.
- Instantaneele noi se publică după clasificarea de risc (verde automat, risc cu `/aproba`,
  blocat cu problemă). Niciun agent nu scrie `/aproba` și nu setează `verifiedAt` de mână:
  doar workflow-ul „Verificarea surselor” îl scrie, din rezultatul măsurat.
- Texte UI: doar prin Paraglide (`m.cheie()`), în `messages/ro.json`. Site-ul e doar în română (decizie confirmată de mentenant).

## Proză în issue-uri, PR-uri și comentarii

- Registru de firmă: impersonal, formal, concis, fără tonuri prietenoase, fără glume, fără „te rog” și fără adresare directă.
- PR-urile urmează `.github/pull_request_template.md` (Ce se schimbă, Dovezi, Ce nu am verificat); problemele urmează șabloanele din `.github/ISSUE_TEMPLATE/`.
- Titlul PR-ului este mesajul commit-ului îmbinat: `tip(zonă): descriere`, la prezent, fără punct final.
- Niciun cuvânt despre instrumentele sau abonamentele folosite pentru a scrie sau a pregăti schimbarea (asistent, model, cont): cititorul e interesat de ce se schimbă și de ce, nu de cum a fost produs.
- Fapte verificabile (adrese oficiale, date, numere de rulare), nu impresii. Ce nu s-a verificat se spune explicit.

## TanStack (versiuni recente, API-uri noi)

- Start 1.17x: rute cu `createFileRoute`, citiri prin `createServerFn`, endpoint-uri
  HTTP cu `server.handlers`. Documentația inclusă: `node_modules/@tanstack/react-start/skills/`.
- Table **v9**: `useTable` + `tableFeatures({...})`, nu `useReactTable`.
  Vezi `node_modules/@tanstack/react-table/skills/`.
- TanStack DB (`@tanstack/react-db`, încă release candidate, versiune fixată exact): doar pentru
  interogări live în browser (căutare, filtre, sortări peste liste lungi), în `apps/web/src/lib/db/`
  și în insule `ClientOnly`. Nu are SSR: conținutul și cifrele rămân redate pe server prin
  `createServerFn`; nu se pun date publicate doar în colecții client. Se trece la 1.0 stabil când apare.

## Stil

- Biome (2 spații, ghilimele simple, fără `;`), TypeScript strict.
- Instantaneele din `apps/web/src/data` se citesc doar prin `apps/web/src/lib/snapshot.ts`, nu prin `import`:
  serverul le reîmprospătează din `main` la fiecare oră, fără publicare.
- Tabele: doar componentele din `apps/web/src/components/ui/table.tsx`; sortare și filtre cu TanStack Table.
- Previzualizarea și verificarea surselor: `PREVIEW` și `isSourceActive` din `apps/web/src/lib/preview.ts`, fără copii locale.
- Identitate vizuală: hârtie de registru, cerneală `ink`; tricolorul (`ro-blue`, `ro-yellow`,
  `ro-red`) doar în marcă (ștampilă, banda de sus). Datele (hărți, grafice) într-o singură
  nuanță neutră, `stamp` (violet), ca nicio culoare de partid să nu se citească în ele. Fără carduri cu umbre, fără etichete ALL CAPS.
