# Cum contribui

Mulțumim! Citește întâi [docs/PRINCIPII.md](../docs/PRINCIPII.md) și [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
Site-ul e **doar în română**: textele, mesajele de commit și discuțiile sunt în română.

## Ce poți face

- **Semnalezi o cifră greșită.** Butonul „Semnalează o problemă” de pe orice pagină deschide
  formularul cu pagina completată. Atașează sursa oficială.
- **Propui o sursă nouă.** Folosește formularul „Sursă nouă de date”: instituția, adresa oficială,
  licența, formatul, frecvența, identificatorii și **ce nu măsoară**. Apoi se adaugă în
  `packages/registry/sources.json` cu `status: "planificat"`.
- **Verifici o sursă din zona gri.** Compari cifrele cu documentul oficial după [docs/VERIFICARE.md](../docs/VERIFICARE.md) și scrii rezultatul în problema deschisă.
- **Corectezi cod sau text.** Începe cu o problemă deschisă sau cu una marcată `bun-prim-contribuție`.

## Cod

Cerințe: Node 22+, pnpm 10, Python 3.12+ cu [uv](https://docs.astral.sh/uv/).

```bash
pnpm install
pnpm dev                       # site-ul pe http://localhost:3000
pnpm verify                    # lint (Biome) + tipuri + teste + build, ca în CI
cd etl && uv sync && uv run pytest && uv run ruff check . && uv run ruff format --check .
```

- Text nou în interfață? Doar prin Paraglide (`m.cheie()`), cheia în `apps/web/messages/ro.json`. Cuvintele: [docs/VOCABULAR.md](../docs/VOCABULAR.md).
- Pagină nouă? Pașii sunt în [docs/ARHITECTURA.md](../docs/ARHITECTURA.md#navigarea).
- Stil: Biome (2 spații, ghilimele simple, fără `;`), TypeScript strict.
- Identitate vizuală: hârtie de registru, cerneală `ink`; tricolorul doar în marcă; datele într-o singură nuanță `stamp`; fără carduri cu umbre și fără etichete cu litere mari.

## Reguli pentru date

- Bani: `Decimal` în Python, `DECIMAL` în SQL și Parquet, șir în JSON și TypeScript. Niciodată float.
- `NULL` nu e `0`. Măsuri diferite (coloana `measure`) nu se adună.
- Orice fapt are `fetch_id`. O sursă căzută produce o chitanță `eroare`, nu zero.
- Fixture-urile sunt sintetice, construite în teste și marcate ca atare. Nu inventăm date.
- Nu setezi `verifiedAt` de mână. Îl scrie un om după verificare (`verifiedBy: "om"`) sau
  workflow-ul „Verificarea surselor” pe nivelul verde (`verifiedBy: "automat"`).

## Cererea de modificare (PR)

1. Pornești de la `main` actual, pe o ramură cu nume scurt (`corectura-buget`, `sursa-ted`).
2. Un PR = o schimbare. Completezi șablonul: ce verifici, ce nu ai verificat.
3. Verificările din CI trebuie să fie verzi. Integrarea se face cu „squash”.
4. Mesajele de commit sunt scurte și în română: `feat(localitati): ...`, `fix: ...`, `docs: ...`.
5. Titlul PR-ului devine commit-ul de pe `main` (squash), deci urmează același format.
6. Ramura se șterge după integrare. Nu se lucrează direct pe `main`: doar publicarea automată
   a datelor (GitHub Actions) scrie acolo.

## Securitate

Pentru vulnerabilități vezi [SECURITY.md](SECURITY.md). Nu le deschide ca problemă publică.

## Licența

Contribuind, accepți ca modificările tale să fie sub licența proiectului, AGPL-3.0-or-later (vezi [LICENSE](../LICENSE) și [docs/COMMERCIAL.md](../docs/COMMERCIAL.md)).
Datele din surse oficiale își păstrează licențele lor: [THIRD_PARTY_NOTICES.md](../docs/THIRD_PARTY_NOTICES.md).
