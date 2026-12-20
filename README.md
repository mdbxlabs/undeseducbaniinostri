# Unde se duc banii noștri?

[![CI](https://github.com/mdbxlabs/undeseducbaniinostri/actions/workflows/ci.yml/badge.svg)](https://github.com/mdbxlabs/undeseducbaniinostri/actions/workflows/ci.yml)

Proiect civic open source care explică, din date oficiale, cum se cheltuiesc banii publici ai
României și ce fac instituțiile care îi votează. Fiecare cifră are **sursa**, **perioada** și
**limitele** ei. O valoare neobișnuită arată unde merită verificat; nu dovedește singură risipă sau
fraudă.

**Site:** [undeseducbaniinostri.ro](https://undeseducbaniinostri.ro). Lansarea publică: 1 ianuarie 2027.

## De ce există

Bugetele, plățile, contractele, voturile și legile sunt publice, dar împrăștiate pe portaluri
diferite, în formate greu de comparat. Proiectul le aduce într-un singur loc, le leagă prin
codurile oficiale (CUI, SIRUTA) și arată de unde vine fiecare număr.

## Ce găsești pe site

| Secțiune                | Pagini                                                                                                                                                  | Surse principale                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Bani publici            | buget pe funcții comparat cu UE, execuția lunară, datoria, fondurile de coeziune, harta autostrăzilor, contractele de drumuri, fișa fiecărei localități | Eurostat, Ministerul Finanțelor, MDLPA, Comisia Europeană, TED, OpenStreetMap |
| Societate și economie   | cele mai recente cifre, economie, drumuri și mobilitate (inclusiv prețul carburanților), sărăcie, sănătate, educație, pensii                            | Eurostat, Buletinul petrolier al UE                                           |
| Legi și politică        | inițiativele legislative, presa lângă date, alegeri, partide, componența Camerei, voturile și fișa fiecărui deputat                                     | Senatul, Camera Deputaților, AEP (prin Code for Romania), fluxuri RSS         |
| Achiziții și instituții | contractele peste pragurile UE, contractele din SEAP, registrul instituțiilor, ce merită verificat, date deschise                                       | TED, SEAP (data.gov.ro), Ministerul Finanțelor                                |
| Ban                     | asistent care răspunde doar din datele site-ului, cu cifrele și sursele lor                                                                             | toate de mai sus                                                              |
| Surse                   | registrul și starea surselor, cum citești sumele, glosar, metodologie                                                                                   |                                                                               |

Fiecare grafic și tabel are legătura „Semnalează…”, care deschide o problemă cu pagina și valorile
completate.

## Cum se citește proiectul

- **Sursă:** registrul [`packages/registry/sources.json`](packages/registry/sources.json) are
  29 de surse, cu titularul, adresa oficială, licența și ce _nu_ măsoară fiecare.
- **Verificare:** o sursă apare pe site doar după verificarea automată cu punctaj (cifrele
  reproduse din fișierul oficial) sau după verificarea unui om. Azi sunt active 17 surse. Metoda:
  [docs/VERIFICARE.md](docs/VERIFICARE.md).
- **Chitanță:** fiecare descărcare primește adresa, data, hash-ul SHA-256 și licența; chitanțele
  se publică pe ramura [`date`](https://github.com/mdbxlabs/undeseducbaniinostri/tree/date).
- **Publicare:** datele noi se publică după risc: direct dacă nu se schimbă nimic neobișnuit, cu
  aprobare într-un PR dacă se schimbă mult, blocate cu o problemă dacă un control pică.

## Regulile, pe scurt

- Nicio cifră fără sursă și dată. Nu inventăm date, nici pentru exemple.
- Plăți, credite aprobate, angajamente și valori estimate rămân măsuri separate și nu se adună.
- Lipsa unei valori nu e zero. O sursă care nu răspunde apare ca atare.
- Identitatea vine din coduri oficiale, nu din nume asemănătoare.
- Un semnal nu e o vină.

Toate regulile: [docs/PRINCIPII.md](docs/PRINCIPII.md). Cuvintele folosite pe site:
[docs/VOCABULAR.md](docs/VOCABULAR.md).

## Limite cunoscute

- Cheltuielile fiecărei instituții (Forexebug) nu sunt publice în format deschis; pentru ele s-a
  pregătit o cerere pe Legea 544/2001 ([docs/cereri/544-forexebug.md](docs/cereri/544-forexebug.md)).
- Achizițiile directe, firmele (ONRC, ANAF), corpusul legilor (Portalul legislativ), deciziile CCR
  și declarațiile de avere nu sunt încă încărcate.
- Voturile sunt doar cele electronice ale Camerei Deputaților, din legislatura care a început în
  decembrie 2024.
- Textele `/confidentialitate` și `/termeni` așteaptă revizia unui jurist.

## Pentru dezvoltatori

Cerințe: Node 22+, pnpm 10, Python 3.12+ cu [uv](https://docs.astral.sh/uv/).

```bash
pnpm install
pnpm dev                   # site-ul pe http://localhost:3000
pnpm verify                # lint + tipuri + teste + build, ca în CI

cd etl && uv sync
uv run pytest
uv run udbn-etl registry   # lista surselor
uv run udbn-etl parquet --out data/parquet   # instantaneele ca tabele Parquet
```

### Date pentru programe și asistenți AI

- **MCP**, doar citire: `https://undeseducbaniinostri.ro/api/mcp`, opt seturi de date
  ([docs/MCP.md](docs/MCP.md)).
- **HTTP**: `/api/surse` (registrul) și `/api/date/<set>` (un set, ca JSON).

Datele din surse neverificate nu se servesc în producție, nici pe site, nici prin API.

### Unde e fiecare lucru

| Director            | Ce conține                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------- |
| `apps/web`          | site-ul (TanStack Start), instantaneele de date în `src/data/`, textele în `messages/ro.json` |
| `etl`               | descărcarea, citirea și verificarea fiecărei surse (Python)                                   |
| `packages/registry` | registrul surselor, validat în TypeScript și Python                                           |
| `tools`             | prerevizia datelor, notele despre licențe, poarta agenților, paznicul surselor                |
| `infra`             | instalarea runner-ului din România                                                            |
| `.github/workflows` | CI, ETL-urile programate, verificarea surselor, imaginea site-ului                            |

### Documentație

| Subiect                                | Document                                                                                                  |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Arhitectura, fluxul datelor, rularea   | [docs/ARHITECTURA.md](docs/ARHITECTURA.md)                                                                |
| Automatizarea și agenții de verificare | [docs/AUTOMATIZARE.md](docs/AUTOMATIZARE.md)                                                              |
| Verificarea surselor                   | [docs/VERIFICARE.md](docs/VERIFICARE.md)                                                                  |
| Performanța și datele mari             | [docs/PERFORMANTA.md](docs/PERFORMANTA.md)                                                                |
| Asistentul Ban                         | [docs/ASISTENT.md](docs/ASISTENT.md)                                                                      |
| Modulul de legi                        | [docs/LEGI.md](docs/LEGI.md)                                                                              |
| Decizii și versiuni                    | [docs/DECIZII.md](docs/DECIZII.md), [docs/RELEASE.md](docs/RELEASE.md), [CHANGELOG.md](docs/CHANGELOG.md) |

Nicio cheie sau parolă nu stă în depozit: cheile (de exemplu `ANTHROPIC_API_KEY` pentru Ban) se
pun doar în variabilele de mediu ale serverului.

## Contribuie

- O cifră greșită: butonul „Semnalează…” de pe site sau o [problemă nouă](https://github.com/mdbxlabs/undeseducbaniinostri/issues/new/choose), cu sursa oficială.
- O sursă nouă, o corectură de cod sau de text: [CONTRIBUTING.md](.github/CONTRIBUTING.md).
- O vulnerabilitate: privat, după [SECURITY.md](.github/SECURITY.md).
- [Cod de conduită](.github/CODE_OF_CONDUCT.md) · [Cum se conduce proiectul](docs/GOVERNANCE.md) · [Licențele datelor](docs/THIRD_PARTY_NOTICES.md)

## Licență

Codul: [GNU Affero General Public License v3.0 sau ulterioară](LICENSE) (AGPL-3.0-or-later). Cine
rulează o versiune modificată ca site publică și codul ei. Pentru folosire într-un produs închis:
[COMMERCIAL.md](docs/COMMERCIAL.md). Datele își păstrează licențele surselor oficiale
([THIRD_PARTY_NOTICES.md](docs/THIRD_PARTY_NOTICES.md)).

Copyright © 2026 Marius Daniel Buzatu și contributorii. Un proiect mdbxlabs.
