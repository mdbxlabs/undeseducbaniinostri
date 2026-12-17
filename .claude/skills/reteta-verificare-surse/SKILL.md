---

name: reteta-verificare-surse
description: Rețetă pentru o problemă deschisă de verificatorul automat (`de-verificat-om` sau `date-gresite`). Investighează cauza, compară cu fișierul oficial și pregătește o corecție în cod; nu verifică și nu aprobă nimic.
---

# Rețetă: verificarea unei surse a ieșit gri sau roșie

Primești textul unei probleme generate de „Verificarea surselor”. Citește `docs/PRINCIPII.md`
și `docs/VERIFICARE.md`, apoi intrarea sursei în `packages/registry/sources.json`.

## Pașii

1. **Citește motivele** din raportul problemei (`motive`, celulele „diferit” sau „lipsă”).
2. **Găsește cauza în cod**, nu în date. Cele mai frecvente:
   - o dimensiune sau un cod greșit în interogarea către sursă (ex. `cofog99`, nu `cofog`);
   - o unitate sau o măsură confundată (lei ≠ euro, PPS ≠ procent);
   - un `null` tratat ca 0;
   - o revizuire oficială a seriei (cifrele sursei s-au schimbat după descărcare).
3. **Reproduce** cu un test sintetic în `etl/tests/` (fixture construit în test, marcat ca atare).
   Nu inventa date și nu copia cifre din memorie.
4. **Corectează** codul din `etl/src/udbn_etl/` și rulează `uv run pytest`, `uv run ruff check .`
   și `uv run ruff format --check .` în `etl/`.
5. **Scrie în fișierul `REZULTAT.md`** (din dosarul de lucru, nu în depozit): cauza, ce ai schimbat,
   ce ai rulat și ce rămâne de decis de un om. Dacă cauza e licența sau un domeniu care nu e
   oficial, nu o schimba: scrie exact ce trebuie decis.

## Interdicții (verificate de un script înainte de PR)

- Nu modifici `verifiedAt`, `verifiedBy` și nu treci nicio sursă în `activ`. Le scrie doar workflow-ul.
- Nu scrii `/aproba`.
- Nu atingi `.github/`, `infra/`, `.claude/`, `docs/verificari/`, `AGENTS.md`, `CLAUDE.md`.
- Nu ocoli o sursă blocată (CAPTCHA, IP, user agent): descrie blocajul în `REZULTAT.md`.
- Nu folosești rețeaua: fără `curl`, `wget`, WebFetch sau WebSearch.
- Text de interfață doar prin Paraglide, bani niciodată ca float, `NULL` ≠ 0.
