# Istoricul versiunilor

## Pregătirea lansării (21.12.2026)

- Infrastructură: domeniul trece prin Cloudflare, cu SSL în modul Full (strict), HTTPS forțat și
  redirecționarea `www` spre domeniul fără prefix. Adresa `contact@undeseducbaniinostri.ro`
  primește mesaje prin redirecționare.
- Configurare: identitatea titularului și adresa de contact ajung în construirea imaginii prin
  variabilele `VITE_TITULAR_*`, `VITE_CONTACT_EMAIL` și `VITE_RESPONSABIL_EDITORIAL`; până atunci
  păreau definite, dar nu intrau în imagine.
- Politica editorială nu mai descrie o funcție retrasă.

## 1.0.0-pre (17.12.2026): pre-lansare, cod public

Depozit nou, `undeseducbaniinostri`, cu numele corect, și domeniul `undeseducbaniinostri.ro`.
Cifrele rămân „Previzualizare” până la verificarea surselor.

### Pagini și date noi

- Drumuri: contractele CNAIR pentru autostrăzi și drumuri expres din TED (2008–2023), pe ani,
  câștigători și oferte unice.
- Mobilitate: kilometri de autostradă pe regiuni, decese rutiere, autoturisme; prețul
  carburanților din Buletinul petrolier al UE, cu un calculator anual exact.
- Comparații cu oricare dintre cele 27 de țări ale UE (până la trei alese de tine) și profil
  radar al localității față de localitățile similare.
- Pagina principală și paginile de secțiune refăcute: hărți și atlase, întrebări cu răspuns
  în date, cuprins pe fiecare pagină.
- „Semnalează…” pe fiecare grafic și tabel.

### Cum e făcut

- Componente Base UI peste tot (butoane, câmpuri, meniu mobil).
- Publicarea datelor după risc: verde direct, risc cu PR și `/aproba`, blocat cu problemă;
  paznicul deschide o problemă când o sursă nu se mai actualizează.
- Imaginea Docker se construiește pe GitHub și se publică în GitHub Container Registry;
  serverul doar o descarcă.
- Ban: limite pe zi păstrate după repornire, adresa clientului luată de la proxy, IPv6 pe /64.

### Licență

- AGPL-3.0-or-later în loc de GPL-3.0, plus `COMMERCIAL.md`.

### După depozitul public (17.12.2026)

- Securitate: Content-Security-Policy și Strict-Transport-Security pe toate răspunsurile;
  restul header-elor (nosniff, referrer-policy, x-frame-options, permissions-policy) rămân.
- Semnătură: „un proiect mdbxlabs” în subsol și pe pagina de credite.
- Control: secțiunea are pagină de prezentare (`/control`), cu cifra anunțurilor de atribuire.
- Legi și politică: cifra legilor adoptate din ultimul an complet.
- Fișa localității pe file: Sinteză, Buget, Comparație, Contracte; alegerea e în adresă (`?fila=`).
- TED: fiecare anunț de atribuire are chitanța descărcării (`fetch_id`) în instantaneu.
- Verificare automată cu punctaj (verde, gri, roșu): COFOG, datorie, indicatori și date recente
  sunt active, cu cifre identice cu Eurostat; chitanțele verificării se publică pe ramura `date`.
- Pagina `/contracte`: contractele din SEAP pe trimestre, autoritățile și câștigătorii cu cele mai mari
  contracte, cele mai mari contracte și valorile improbabile, excluse din totaluri.
- ETL SICAP (`udbn-etl sicap`): contractele atribuite prin SEAP, inclusiv sub pragurile UE, din
  setul ADR de pe data.gov.ro. Contractele republicate și asocierile se numără o dată; contractele,
  contractele subsecvente și acordurile-cadru rămân măsuri separate.
- Verificare prin reproducere pentru MF, MDLPA, TED, Senat, Rezultate Vot, fonduri de coeziune
  și buletinul petrolier; licența nu mai blochează publicarea, raportul notează temeiul de
  reutilizare (decizia 11).
- Agenți de verificare pe serverul din România (`docs/AUTOMATIZARE.md`): rezolvă problemele de date deschise de
  sistem prin PR-uri, cu rețete în `.claude/skills/` și o poartă care interzice `verifiedAt`,
  `/aproba`, workflow-uri și infrastructură. COFOG se actualizează lunar, nu săptămânal.

### 20.12.2026

- Verificarea încrucișată (decizia 14): autostrăzile din OpenStreetMap se compară cu traseele
  oficiale ale loturilor CNIR și cu lungimea oficială raportată la Eurostat.
- Autostrăzi, legăturile oficiale: lungimea raportată de România la Eurostat (`road_if_motorwa`),
  loturile CNIR (sursă nouă `cnir-proiecte`, de pe cnir.ro: stadiu, procentul lucrărilor, lungime,
  valoare fără TVA, antreprenor, cu verificare automată pe eșantion) și contractele TED care
  numesc autostrada în titlu. Lista domeniilor oficiale a verificatorului: `cnair.ro` scos (alt
  site, fără legătură cu CNAIR), `cnadnr.ro` și `cnir.ro` adăugate.
- Harta autostrăzilor și a drumurilor expres (`/autostrazi`), din extrasul OpenStreetMap pentru
  România (Geofabrik, sumă MD5 verificată): în exploatare, în construcție, planificate, cu lungimea
  măsurată pe teritoriul țării; ETL săptămânal `etl-autostrazi.yml`, sursa `osm-autostrazi`.
- Fișa fiecărui deputat (`/deputati/<id>`): mandatul, grupul, de câte ori apare pe lista nominală
  din voturile ținute cât a avut mandat și cum a votat; legată din Camera, Voturi și căutare.
- Căutarea din antet găsește și firme (contracte TED), deputați și inițiative legislative.
- Arhiva: fișierele originale se copiază într-un spațiu de stocare S3, iar instantaneele devin
  tabele Parquet cu manifest (`udbn-etl arhiva`, `udbn-etl parquet`, workflow-ul „Arhiva Parquet”).
- Cod: o singură definiție a previzualizării și a verificării surselor; toate tabelele folosesc
  componentele comune; codul nefolosit e verificat cu knip în CI.

### 18.12.2026

- Voturile electronice ale Camerei Deputaților: pagina `/voturi`, cu totalurile pe grupuri și pe
  deputați și ultimele voturi, cu legătura oficială. Instantaneul are 2.228 de voturi
  (22.12.2024–16.12.2026), inclusiv ședințele comune; verificările de prezență nu sunt voturi.
- Performanță: cache de răspunsuri în memorie, comprimat brotli sau gzip, cu încălzire la pornire;
  paginile Drumuri, Mobilitate, Societate și temele trimit doar datele afișate.
- Toate cele 17 surse active sunt verificate automat, cu cifre identice cu fișierele oficiale.
- Postgres și Drizzle, nefolosite în producție, au fost eliminate; site-ul citește instantanee JSON.
- Documentația a fost revizuită: planurile, propunerile și detaliile de infrastructură care nu
  privesc cititorii au fost scoase; rularea și opțiunile de build sunt în `docs/ARHITECTURA.md`.
- Rădăcina depozitului păstrează doar `README.md`, `LICENSE`, `AGENTS.md`, `CITATION.cff` și
  configurația; documentele comunității sunt în `.github/`, celelalte în `docs/`, iar sursele
  identității vizuale în `tools/brand/`.

## 0.9.0-beta.1 (11.12.2026): prima versiune pre-stabilă

Tot ce e în site e construit din surse oficiale, dar **nicio sursă nu e încă verificată de un
om** (vezi `docs/VERIFICARE.md`). De aceea versiunea beta se rulează cu
`VITE_PREVIEW=1`: cifrele apar cu avertismentul „Previzualizare”.

### Pagini

- Bani publici: buget pe funcții, execuție bugetară lunară, datorie publică, fonduri europene
  de coeziune 2014-2020, bugete locale pe UAT (hartă și pe locuitor).
- Societate și economie: sărăcie, sănătate, educație, pensii, economie, cele mai recente cifre
  (inflație, șomaj, PIB, salarii).
- Legi și politică: inițiative legislative (Senat), alegeri, partide.
- Achiziții și instituții: anunțuri TED, registrul instituțiilor publice, „Cosa controlăm”,
  date deschise (CSV/JSON).
- Ban, asistentul datelor (necesită o cheie AI), server MCP, harta site-ului, confidențialitate
  și termeni.

### Cum e făcut

- Navigare pe 5 secțiuni cu bară de secțiune, meniu mobil și pagini de prezentare.
- Prerevizie automată a datelor în CI și agentul `revizor-date`.
- 54 de teste end-to-end cu verificare de accesibilitate, teste unitare și ETL în CI.

### Cunoscute, încă nefăcute

- Nicio sursă verificată de un om; privacy și termeni de revizuit juridic.
- Inflația Eurostat se oprește la 12.2025 (pagina o spune).
- Fără pagina Imprese, fără comparația salarii/pensii cu inflația (lipsesc surse verificabile).
- SICAP, ONRC, voturile Camerei și corpusul de legi cer un server cu IP din România.
- Versiunea în engleză nu a fost recitită integral.

## Ce înseamnă „beta”, „rc”, „stabilă”

Vezi `docs/RELEASE.md`.
