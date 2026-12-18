# Principii

Acestea sunt reguli de produs, nu sugestii. Un PR care le încalcă nu intră.

## Date

1. **Nicio cifră fără sursă și dată.** Fiecare fapt dintr-un instantaneu are un `fetch_id`
   care duce la chitanța descărcării: adresă, dată, hash SHA-256, licență.
2. **Nu inventăm date.** Fixture-urile de test sunt sintetice și marcate ca atare;
   nu ajung niciodată pe site.
3. **Măsuri diferite nu se adună.** Credite inițiale, credite definitive, angajamente,
   plăți, valoarea atribuită a unui contract și estimările din fișele financiare sunt
   lucruri diferite. Coloana `measure` le ține separate.
4. **Lipsa nu este zero.** O valoare lipsă rămâne `NULL` și se afișează ca lipsă.
5. **Banii sunt zecimale exacte.** `Decimal` în Python, `DECIMAL` în SQL și Parquet, șir în JSON. Niciodată float.
6. **Identitatea vine din coduri, nu din nume.** Instituțiile se leagă prin CUI,
   localitățile prin SIRUTA. Un nume asemănător nu dovedește că e aceeași entitate.
7. **O sursă care nu răspunde rămâne vizibil căzută.** Eroarea devine chitanță cu
   status `eroare`; nu o transformăm în zero și nu servim tăcut date vechi.

## Interpretare

8. **Un semnal nu este o vină.** O valoare neobișnuită arată unde merită să te uiți.
   Nu dovedește risipă, fraudă sau corupție.
9. **Spunem ce nu măsoară sursa.** Fiecare sursă din registru are câmpul `notMeasured`.
10. **Comparăm doar ce e comparabil**, și spunem explicit când o comparație are limite.

## Legi

11. **Textul oficial este cel din Monitorul Oficial.** Forma consolidată ajută la
    citire, dar nu are valoare oficială.
12. **Controalele automate întâi, cele cu AI după.** Trimiterile rupte și termenele
    depășite se verifică determinist. Dublurile și contradicțiile propuse de un model
    sunt doar candidați până când un om le confirmă.

## Interfață

13. Accesibilitate WCAG 2.2 AA, navigare din tastatură, mișcare redusă respectată.
14. Site-ul e doar în română; orice text din interfață trece prin Paraglide (`messages/ro.json`).
