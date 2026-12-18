## Ce se schimbă

Rezultatul vizibil și limitele schimbării. Legătura cu problema (`Closes #...`, singura formă pe care GitHub o recunoaște pentru închidere automată), dacă există.

## Dovezi

- [ ] Diferența se oprește la problema descrisă.
- [ ] Am adăugat sau actualizat teste care ar pica fără schimbare.
- [ ] `pnpm verify` trece. Dacă am atins `etl/`: `uv run pytest`, `ruff check`, `ruff format --check`.

### Date publice (dacă PR-ul adaugă sau schimbă date)

- [ ] Adresa oficială, titularul, licența, perioada și data descărcării sunt explicite.
- [ ] Banii sunt `numeric` / `Decimal` / șir, niciodată float. `NULL` nu e `0`.
- [ ] Măsuri diferite (angajamente, credite, plăți, estimări) nu se adună.
- [ ] Orice fapt are `fetch_id`; o sursă căzută produce o chitanță `eroare`, nu zero.
- [ ] Textul nu spune nimic despre risipă, fraudă sau vină pe care datele nu o dovedesc.
- [ ] Nu am setat `verifiedAt` de mână: o sursă devine `activ` prin verificarea unui om sau prin verificarea automată verde (`docs/VERIFICARE.md`).

### Interfață (dacă PR-ul schimbă ce vede cititorul)

- [ ] Texte doar prin Paraglide (`m.cheie()`, în `messages/ro.json`).
- [ ] Am verificat tastatura, focusul și stările gol / eroare / încărcare.
- [ ] Am verificat 390, 768 și 1280 px, fără scroll lateral sau conținut ascuns.
- [ ] Tabelele și graficele au echivalent accesibil; datele folosesc doar nuanța `stamp`.
- [ ] Fără carduri cu umbre și fără etichete cu litere mari.

## Ce nu am verificat

Listează exact ce a rămas neverificat: dispozitive, surse, medii, verificări externe.
