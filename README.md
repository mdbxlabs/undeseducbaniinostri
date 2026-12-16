# Unde se duc banii noștri?

[![CI](https://github.com/mariusdanielbuzatu/undeseducbaniinostri/actions/workflows/ci.yml/badge.svg)](https://github.com/mariusdanielbuzatu/undeseducbaniinostri/actions/workflows/ci.yml)

Proiect civic open source care citește bugetele, contractele și legile României din sursele
oficiale și le face ușor de înțeles. Fiecare cifră vine cu **sursa**, **perioada** și **limitele** ei.

> **Stare: beta (`0.9.0-beta.1`).** Nicio cifră nu apare în versiunea publică până când sursa ei nu e
> verificată de un om. Versiunea beta le arată cu banda „Previzualizare”. Vezi
> [starea surselor](packages/registry/sources.json), [CHANGELOG](CHANGELOG.md) și
> [planul de lucru](docs/PLAN.md).

## Ce arată

| Secțiune  | Ce găsești                                                                                                                                                      | Sursa                                                          |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Bani      | cheltuielile pe funcții față de UE și vecini, execuția lunară, datoria, fondurile europene, bugetul fiecărei primării (cu comparație între localități similare) | Eurostat, Ministerul Finanțelor, MDLPA, INS, Comisia Europeană |
| Societate | cifre recente, economie, sărăcie, sănătate, educație, pensii                                                                                                    | Eurostat                                                       |
| Politică  | inițiativele legislative de la Senat, alegeri, partide                                                                                                          | senat.ro, AEP prin Code for Romania                            |
| Control   | anunțurile de atribuire peste pragurile UE, instituțiile și ordonatorii de credite                                                                              | TED, Ministerul Finanțelor                                     |
| Ban       | asistent care răspunde doar din aceste date, cu cifrele și sursele lor                                                                                          | toate de mai sus                                               |
| Surse     | registrul, starea surselor, glosar, „Cum citești sumele”, metodologie                                                                                           |                                                                |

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
`postgres://udbn:udbn@localhost:5432/postgres`. Rularea pe server: [docs/HOSTING.md](docs/HOSTING.md).
Arhitectura: [docs/ARHITECTURA.md](docs/ARHITECTURA.md).

## Comunitate

- [Cum contribui](CONTRIBUTING.md) · [Cod de conduită](CODE_OF_CONDUCT.md) · [Cum se conduce proiectul](GOVERNANCE.md)
- [Securitate](SECURITY.md): vulnerabilitățile se raportează privat.
- [Note despre datele terțe](THIRD_PARTY_NOTICES.md): licențele datelor.
- O cifră greșită? Butonul „Semnalează o problemă” de pe site, sau o [problemă nouă](../../issues/new/choose).

## Licență

Codul: vezi [LICENSE](LICENSE). Datele își păstrează licențele surselor oficiale.
