# Performanță și scalare

Măsurat la 2026-12-18, producție (`undeseducbaniinostri.ro`, serverul din România, fără CDN) și
aceeași imagine rulată local.

## Ce s-a măsurat

| Pagină       | Producție (din străinătate) | Server, la rece | Server, la cald | HTML necomprimat |
| ------------ | --------------------------- | --------------- | --------------- | ---------------- |
| `/bani`      | 3,1 s                       | 1,7 s           | 0,21 s          | 70 KB            |
| `/`          | 1,8 s                       | —               | 0,19 s          | 86 KB            |
| `/camera`    | 1,1 s                       | —               | 0,02 s          | 116 KB           |
| `/achizitii` | 1,2 s                       | —               | 0,07 s          | 55 KB            |

- Randarea pe server e mică pe lângă timpul total: restul e transport (rețea, TLS, octeți).
- HTML-ul nu era comprimat (fișierele din `/assets` erau); fiecare cerere reface randarea.
- Antetul `cache-control` anunța deja `s-maxage=300`, dar nimic în față nu îl folosea.

## Ce s-a schimbat în aplicație (`apps/web/src/lib/response-cache.ts`)

- Cache de răspunsuri HTML în memorie, cu aceeași semantică ca antetul (proaspăt 5 min, apoi
  stale-while-revalidate 24 h, reîmprospătare în fundal), o singură randare pe pagină la cereri
  simultane și plafon de memorie (64 MB, cele mai vechi ies primele).
- Corpul se comprimă o dată (brotli sau gzip, după `Accept-Encoding`) și se păstrează comprimat;
  `ETag` și `304`; `Vary: Accept-Encoding`.
- Nu se rețin: `/api/`, răspunsuri non-200, non-HTML, cu `Set-Cookie`, metode ne-GET.
- Încălzire la pornire: paginile principale se randează o dată, pe rând.
- Rezultat local: TTFB de la 0,2–1,7 s la 1,5–10 ms; `/camera` de la 116 KB la 16 KB.
- `CACHE_RASPUNSURI=0` oprește cache-ul fără rebuild.

## De ce nu o bază de date pentru tot

Datele mici și revizuite (bugete, datorie, componența Camerei) rămân instantanee JSON în depozit:
au istoric, se revizuiesc într-un PR și se verifică automat. Costul crește însă cu volumul:

- depozitul are deja circa 160 MB istoric, iar `achizitii-ted.json` singur are 9 MB;
- fiecare actualizare înseamnă commit, construirea imaginii și deploy;
- sursele următoare sunt de ordinul milioanelor de rânduri (achiziții directe SICAP, firme ONRC).

## Plan pentru volume mari (necesită decizii și secrete de la mentenant)

1. **Parquet și DuckDB, fără server de bază de date.** Seturile mari se scriu ca Parquet (ZSTD,
   `DECIMAL` pentru sume) într-un spațiu de stocare de obiecte; DuckDB le interoghează în ETL și
   produce instantaneele. Măsurătoare din 18.12.2026, pe 630.000 de rânduri reale (avizele TED
   2024–2026 și voturile Camerei): Parquet ZSTD 9 ocupă 2,7 MB, Postgres 62,1 MB cu indexuri,
   CSV 21,3 MB; numărarea câștigătorilor distincți pe CPV durează 49 ms față de 733 ms; sumele sunt
   identice la ban în ambele. Comanda `udbn-etl parquet` produce deja tabelele din instantanee:
   28 MB de JSON devin 5,4 MB de Parquet (1,14 milioane de rânduri, 21 de tabele).
2. **Manifest în depozit pentru fiecare set din bază**: număr de rânduri, sumă de control,
   `fetch_id` și data; verificatorul automat compară manifestul cu sursa oficială.
3. **Publicare fără rebuild** pentru datele din bază: imaginea nu se mai reface la fiecare
   actualizare; cache-ul de mai sus expiră singur în 5 minute.
4. **Deploy automat**: secretul `DOKPLOY_DEPLOY_URL` în GitHub, ca fiecare imagine nouă să ajungă
   fără pas manual.

## CDN (Cloudflare, #16)

Antetele sunt deja potrivite pentru un CDN. Setări recomandate după ce domeniul trece prin
Cloudflare: SSL Full (strict), Always HTTPS, regulă de cache pentru HTML cu „Respect origin
Cache-Control” (nu ocolește `/api/`), Tiered Cache, Brotli, HTTP/3. Cu CDN, TTFB-ul din afara
României coboară la zeci de milisecunde, iar serverul primește o cerere la 5 minute pe pagină.
