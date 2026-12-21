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

## Persoane și corectare

15. **Persoane doar când sursa și mandatul o justifică.** Publicăm date despre persoane fizice
    numai pentru funcții publice, legate de mandat, din surse oficiale. Când valoarea civică se
    obține prin agregare, se preferă agregarea. Nu deducem orientări politice și nu publicăm
    adrese, date de familie sau averi.
16. **Perioada de publicare a sursei contează.** Când o sursă publică un fapt doar o perioadă
    limitată, arhitectura trebuie să poată aplica aceeași păstrare, chiar dacă faptele istorice au
    fost descărcate.
17. **Dreptul la replică.** Orice persoană poate semnala o eroare de analiză, o legătură greșită
    sau o sursă mai nouă ([docs/legal/PROCEDURA-RECTIFICARI.md](legal/PROCEDURA-RECTIFICARI.md)).
    Corecturile sunt înregistrate și explicate public.
18. **Procedura legală aparține autorităților.** Sancțiunile, răspunderea disciplinară, civilă sau
    penală sunt ale instituțiilor competente. Site-ul ușurează găsirea și verificarea faptelor
    publice; nu înlocuiește procesul.

## Interfață

13. Accesibilitate WCAG 2.2 AA, navigare din tastatură, mișcare redusă respectată.
14. Site-ul e doar în română; orice text din interfață trece prin Paraglide (`messages/ro.json`).
