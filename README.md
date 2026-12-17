# Unde se duc banii noștri?

[![CI](https://github.com/mariusdanielbuzatu/undeseducbaniinostri/actions/workflows/ci.yml/badge.svg)](https://github.com/mariusdanielbuzatu/undeseducbaniinostri/actions/workflows/ci.yml)

Proiect civic open source care citește bugetele, contractele și legile României din sursele
oficiale și le face ușor de înțeles. Fiecare cifră vine cu **sursa**, **perioada** și **limitele** ei.

Site: [undeseducbaniinostri.ro](https://undeseducbaniinostri.ro) (lansare la 1 ianuarie 2027).

> **Stare: pre-lansare (`1.0.0-pre`).** Codul e public, datele se actualizează singure din
> surse oficiale. Nicio cifră nu apare ca definitivă până când sursa ei nu e verificată de un om:
> până atunci site-ul le arată cu banda „Previzualizare”. Vezi
> [starea surselor](packages/registry/sources.json), [CHANGELOG](CHANGELOG.md) și
> [planul de lucru](docs/PLAN.md).

## Ce arată

| Secțiune         | Ce găsești                                                                                                                                                  | Sursa                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Bani publici     | cheltuielile pe funcții față de țările UE alese de tine, execuția lunară, datoria, fondurile europene, contractele de autostrăzi, bugetul fiecărei primării | Eurostat, Ministerul Finanțelor, MDLPA, INS, Comisia Europeană, TED |
| Societate        | cifre recente, economie, mobilitate (autostrăzi pe regiuni, prețul carburanților), sărăcie, sănătate, educație, pensii                                      | Eurostat, Buletinul petrolier al UE                                 |
| Legi și politică | inițiativele legislative de la Senat, știrile din presă puse lângă date, alegeri, partide                                                                   | senat.ro, fluxurile RSS ale redacțiilor, AEP prin Code for Romania  |
| Control          | contractele peste pragurile UE, instituțiile și ordonatorii de credite, ce merită verificat, date deschise                                                  | TED, Ministerul Finanțelor                                          |
| Ban              | asistent care răspunde doar din aceste date, cu cifrele și sursele lor                                                                                      | toate de mai sus                                                    |
| Surse            | registrul, starea surselor, glosar, „Cum citești sumele”, metodologie                                                                                       |                                                                     |

Fiecare grafic și tabel are un link „Semnalează…” care deschide o problemă cu pagina și valorile
deja completate.

Aceleași date sunt disponibile pentru asistenți AI, doar pentru citire, la `/api/mcp`.

## Regulile

- Nicio cifră fără sursă și dată.
- Nu inventăm date, nici pentru exemple pe site.
- Plăți, sume aprobate, angajamente și estimări rămân măsuri separate.
- Un semnal nu e o vină: arată unde merită verificat.
- Dacă o sursă nu răspunde, pagina spune asta; lipsa unei cifre nu e zero.

Detalii în [docs/PRINCIPII.md](docs/PRINCIPII.md).

## Ce urmează

| Ce                                                         | Ce lipsește                                      |
| ---------------------------------------------------------- | ------------------------------------------------ |
| Corpusul legilor, trimiteri rupte, decizii CCR fără urmare | acces la legislatie.just.ro (server în România)  |
| Achizițiile sub pragurile UE, firmele                      | acces la data.gov.ro (SICAP, ONRC)               |
| Voturile nominale ale deputaților                          | acces la cdep.ro                                 |
| Cheltuielile fiecărei instituții                           | cerere Legea 544 sau acces Forexebug             |
| Salarii și pensii față de inflație                         | surse verificabile pentru salariul net și pensie |

## Pentru dezvoltatori

Cerințe: Node 22+, pnpm 10, Python 3.12+ cu [uv](https://docs.astral.sh/uv/), Postgres 16.

```bash
pnpm install
pnpm dev                   # site-ul pe http://localhost:3000
pnpm verify                # lint + tipuri + teste + build (ca în CI)

cd etl && uv sync
uv run pytest
uv run udbn-etl registry   # lista surselor
```

Testele cu baza de date rulează când e setată `TEST_DATABASE_URL`, de exemplu
`postgres://udbn:udbn@localhost:5432/postgres`.

| Ce                         | Unde                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| Arhitectura                | [docs/ARHITECTURA.md](docs/ARHITECTURA.md)                                                  |
| Cum se actualizează datele | [docs/AUTOMATIZARE.md](docs/AUTOMATIZARE.md), [docs/VERIFICARE.md](docs/VERIFICARE.md)      |
| Găzduirea                  | [docs/HOSTING.md](docs/HOSTING.md): imaginea se construiește pe GitHub, serverul o descarcă |
| Asistentul Ban             | [docs/ASISTENT.md](docs/ASISTENT.md)                                                        |

Nicio cheie sau parolă nu stă în repository: cheile (de exemplu `ANTHROPIC_API_KEY`) se pun doar
în variabilele de mediu ale serverului.

## Comunitate

- [Cum contribui](CONTRIBUTING.md) · [Cod de conduită](CODE_OF_CONDUCT.md) · [Cum se conduce proiectul](GOVERNANCE.md)
- [Securitate](SECURITY.md): vulnerabilitățile se raportează privat.
- [Note despre datele terțe](THIRD_PARTY_NOTICES.md): licențele datelor.
- O cifră greșită? Butonul „Semnalează o problemă” de pe site, sau o [problemă nouă](../../issues/new/choose).

## Licență

Codul: [GNU Affero General Public License v3.0 sau ulterioară](LICENSE) (AGPL-3.0-or-later).
Poți folosi, modifica și redistribui codul; dacă rulezi o versiune modificată ca site, publici și
codul ei. Pentru folosire într-un produs închis: [COMMERCIAL.md](COMMERCIAL.md).

Datele își păstrează licențele surselor oficiale ([THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)).

Copyright © 2026 Marius Daniel Buzatu și contributorii.
