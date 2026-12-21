# Modulul de legi: metodă

Codul: `etl/src/udbn_etl/legi/`. Motorul primește textul actelor (de la orice sursă)
și produce **semnale cu dovadă**. Un semnal arată unde merită verificat; nu e un
verdict juridic și nu înlocuiește un jurist.

## Ce citim din text

| Pas        | Fișier          | Ce extrage                                                                                                           |
| ---------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| Structură  | `structura.py`  | articole (inclusiv `5^1` și `I`, `II` din legile de modificare), alineate, litere                                    |
| Trimiteri  | `trimiteri.py`  | „art. 5 alin. (2) lit. b) din Legea nr. 98/2016”, „art. 3 din prezenta lege”; legi, OUG, OG, HG, decizii CCR, ordine |
| Modificări | `modificari.py` | formulele din Legea nr. 24/2000: „se modifică”, „se abrogă”, „se introduce articolul 9^1”                            |

O trimitere către un act fără număr („din Codul fiscal”) nu e ghicită: e ignorată.

## Controale (deterministe)

| Semnal                   | Când apare                                                                                                           | Ce nu dovedește                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `trimitere-ruptă`        | articolul sau alineatul citat nu există în actul țintă                                                               | poate fi o greșeală a sursei sau a corpusului nostru                                          |
| `trimitere-abrogată`     | articolul citat a fost abrogat integral                                                                              | trimiterea poate fi intenționată (dispoziții tranzitorii)                                     |
| `normă-lipsă`            | termenul pentru normele de aplicare a trecut și niciun act din corpus nu se declară „de aplicare a” legii            | corpusul poate fi incomplet                                                                   |
| `decizie-ccr-neaplicată` | după 45 de zile de la publicarea unei decizii CCR, articolul nu a fost modificat sau abrogat (Constituția, art. 147) | articolul își încetează oricum efectele; semnalul arată doar lipsa intervenției legiuitorului |

Controalele verifică doar actele prezente în corpus: o trimitere către un act pe care
nu îl avem nu e raportată ca ruptă.

## Următorii pași

- Corpusul: serviciul web al Portalului legislativ, de pe serverul din România
  (vezi [ARHITECTURA.md](ARHITECTURA.md#rulare-și-publicare)).
- Dubluri și contradicții: candidați găsiți prin similaritate (embeddings), apoi
  revizuiți de un om. Nu publicăm candidați nerevizuiți.
