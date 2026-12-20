# Verificarea surselor

O sursă devine `activ` (și cifrele ei apar public pe site) doar după ce cifrele de pe site au
fost comparate cu sursa oficială. Comparația o face fie verificatorul automat, fie un om.

## Verificarea automată cu punctaj (din 18.12.2026, decizia 1)

Workflow-ul „Verificarea surselor” (`.github/workflows/verificare-surse.yml`, săptămânal și
manual) rulează `udbn-etl verifica` pentru sursele care au un verificator
(`etl/src/udbn_etl/verificare/`). Pentru fiecare sursă:

1. alege la întâmplare, cu o sămânță notată în raport, celule din instantaneul de pe site
   (cel puțin jumătate pentru România);
2. cere sursei oficiale **doar acea celulă** și o citește cu un parser separat de cel din ETL;
3. compară valorile ca `Decimal`, exact; fiecare descărcare lasă o chitanță (`fetch_id`).

| Nivel | Când                                                                                                 | Ce se întâmplă                                                                    |
| ----- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| verde | cel puțin 10 celule identice, nicio diferență, domeniu oficial                                       | sursa devine `activ`, `verifiedBy: "automat"`; pe site scrie „verificată automat” |
| gri   | celule nedescărcate, prea puține celule, date revizuite de sursă după instantaneu, domeniu neoficial | nimic nu se schimbă; problemă `de-verificat-om` cu motivele                       |
| roșu  | o valoare diferă de sursa oficială fără o revizie care s-o explice, sau lipsește la sursă            | o sursă activă revine `in-lucru` (cifrele dispar); problemă `date-gresite`        |

O verificare umană (`verifiedBy: "om"`) nu e înlocuită de una automată, dar un roșu o
dezactivează. Rapoartele, cu fiecare celulă comparată, sunt în `docs/verificari/`.

Licența nu este o poartă de publicare (decizia 11). Raportul notează temeiul de reutilizare:
licența deschisă declarată de editor (CC BY 4.0, CC0, OGL-ROU-1.0) sau, când lipsește, Legea
179/2022 (Directiva (UE) 2019/1024) pentru documentele sectorului public românesc și Decizia
2011/833/UE pentru documentele Comisiei. Textele oficiale nu sunt protejate de dreptul de autor
(Legea 8/1996, art. 9). La fel procedează DoveVannoINostriSoldi: `not-declared` e o mențiune
de reutilizare, nu un filtru, iar lipsa licenței se acoperă prin art. 52 CAD.

Surse cu verificator pe celulă: `eurostat-cofog`, `eurostat-datorie`, `eurostat-indicatori`,
`eurostat-recente`.

### Verificarea prin reproducere

Pentru sursele fără interogare pe celulă (MF, MDLPA, TED, Senat, Rezultate Vot, fondurile de
coeziune, buletinul petrolier), verificatorul rulează din nou ETL-ul, cu descărcare nouă, într-un
fișier temporar (`etl/src/udbn_etl/verificare/reproducere.py`). Alege 30 de valori din
instantaneul publicat, prezente și în reproducere, identificate după cheia rândului, nu după
poziție, și le compară ca `Decimal`.

- Valoare identică: celula e confirmată.
- Valoare diferită, cu același fișier oficial (sha256 egal): roșu, eroare de citire sau de publicare.
- Valoare diferită, cu fișier oficial schimbat sau fără amprentă: revizie a sursei, gri; ETL-ul
  reîmprospătează datele.

Titlurile presei (`presa-rss`) se verifică la fel: titlul și legătura publicate trebuie să apară
identic în fluxul actual al publicației. Sursa primară e chiar publicația, deci regula domeniului
oficial nu se aplică (`editor_propriu`).

Rezultatele alegerilor (`rezultatevot`) se verifică pe eșantion (`verificare/alegeri.py`):
rezultatul național, 4 județe și 4 UAT-uri, fiecare număr comparat cu `rezultatevot.ro`.

Limita: reproducerea folosește parserul ETL-ului, deci confirmă că site-ul arată ce conține azi
fișierul oficial, nu că parserul e corect. Erorile de citire le prind testele ETL, clasificarea de
risc la publicare și agenții de verificare (`docs/AUTOMATIZARE.md`).

### Verificarea încrucișată (din 20.12.2026, decizia 14)

O sursă care nu e publicată de o instituție (de exemplu OpenStreetMap, o bază de date
comunitară) poate deveni verde doar dacă **fiecare** celulă a raportului e o comparație cu o
sursă oficială, iar toate comparațiile sunt compatibile. Dacă o singură celulă trimite la o
adresă neoficială, sursa rămâne gri.

`osm-autostrazi` (`etl/src/udbn_etl/verificare/autostrazi.py`):

- pentru fiecare lot CNIR cu traseu GeoJSON oficial se măsoară ce parte din traseu are, la cel
  mult 400 m, o linie OSM în fiecare stare. Un lot în execuție trebuie să apară în OSM, în
  construcție sau deschis, pe cel puțin 80 % din traseu; un lot neînceput (licitație,
  contestație, proiectare) nu poate apărea deschis pe mai mult de jumătate din traseu;
- totalul autostrăzilor deschise trebuie să fie cel puțin cifra oficială Eurostat a ultimului
  an raportat și cel mult aceasta plus 250 km pentru fiecare an trecut de atunci.

Legăturile rutiere și nodurile nu intră în comparație: traseul lor oficial e lipit de autostrăzi
deja deschise, iar culoarul de 400 m nu le poate deosebi de drumul existent (prima rulare,
50564940045, a marcat astfel greșit legătura A0–Terminal 2 AIHC).

În OSM, „în construcție” include și loturi cu contract semnat sau în proiectare, unde lucrările
nu au început (de exemplu loturile A8 1C, 2A, 2B); regula o acceptă, iar pagina numește starea
„în construcție sau contractate”.

Limită: rețeaua deja deschisă nu se compară tronson cu tronson, pentru că nu există încă o
sursă oficială deschisă cu traseele în exploatare.

## Verificarea de către un om

Pentru sursele fără verificator sau în zona gri: durează 5–10 minute pe sursă.

Pentru fiecare sursă de mai jos:

1. Deschide pagina oficială și caută cifrele din tabel.
2. Dacă se potrivesc, verifică și licența / condițiile de reutilizare.
3. În `packages/registry/sources.json`, la sursa respectivă, pune
   `"status": "activ"`, `"verifiedAt": "AAAA-LL-ZZ"` (data verificării) și `"verifiedBy": "om"`.
   Doar mentenantul face acest pas.

Dacă o cifră nu se potrivește, **nu** activa sursa: deschide o problemă pe GitHub.

## eurostat-cofog — Cheltuieli publice pe funcții

Pagina: <https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table>
(alege Geopolitical entity = Romania, Sector = General government, Unit = Percentage of GDP).

| Ce                       | An   | Pe site        | De găsit la Eurostat       |
| ------------------------ | ---- | -------------- | -------------------------- |
| Total cheltuieli publice | 2024 | 43,3 % din PIB | Total, % of GDP            |
| Sănătate (GF07)          | 2024 | 5,2 % din PIB  | Health                     |
| Protecție socială (GF10) | 2024 | 13,6 % din PIB | Social protection          |
| Media UE, total          | 2024 | 48,8 % din PIB | European Union (27), Total |

Licență: Eurostat permite reutilizarea cu atribuire (CC BY 4.0).

## mf-executie-bgc — Execuția bugetului general consolidat

Fișier: <https://mfinante.gov.ro/static/10/Mfp/buletin/executii/bgc31102026.xlsx>
(coloana „Buget general consolidat — Sume”, în milioane lei).

| Ce                                   | Pe site                       | În fișier        |
| ------------------------------------ | ----------------------------- | ---------------- |
| Venituri totale, 1 ian.–31 oct. 2026 | 596,3 mld. lei                | 596.319,8        |
| Cheltuieli totale                    | 678,2 mld. lei                | 678.197,8        |
| Deficit                              | 81,9 mld. lei; 3,92 % din PIB | −81.878,1; −3,92 |

Licență: de verificat (informații publice; Legea 179/2022 privind reutilizarea).

## mf-lista-entitati-publice — Lista entităților publice

Pagina: Transparență bugetară → „Alte rapoarte” → „Lista entităților publice”.

| Ce                                       | Pe site                           | În fișier                       |
| ---------------------------------------- | --------------------------------- | ------------------------------- |
| Număr de entități                        | 13.485                            | numărul de rânduri (fără antet) |
| Spitalul Clinic Județean de Urgență Cluj | CUI 4288080, Ministerul Sănătății | același rând                    |

Licență: de verificat.

## mdlpa-bugete-locale-uat — Bugetele locale pe UAT

Fișier: <https://dpfbl.mdlpa.ro/venituri_si_cheltuieli_uat/Anexa24_2025.xlsx>
(foaia cu cheltuielile pe titluri, „Detaliere pe consiliu, municipii, orașe și comune”).

| Ce                                 | Pe site                            | În fișier                                                |
| ---------------------------------- | ---------------------------------- | -------------------------------------------------------- |
| Alba Iulia, cheltuieli totale 2025 | 424,3 mil. lei                     | rândul „4562923 - MUNICIPIUL ALBA IULIA”, 424.339.316,37 |
| Alba Iulia, învățământ 2025        | 1.111 lei/locuitor (82,4 mil. lei) | coloana 65.02, 82.427.585,17; populația din INS TEMPO    |
| Număr de UAT-uri cu date           | 3.228 (cu consiliile județene)     | rândurile cu cod fiscal + consiliile județene            |

## mdlpa-populatie-uat — Populația pe UAT

Fișier: <https://dpfbl.mdlpa.ro/documents/PDOM_SIRUTA2023.xlsx>

| Ce                       | Pe site          | În fișier    |
| ------------------------ | ---------------- | ------------ |
| Alba Iulia (SIRUTA 1017) | 74.481 locuitori | 74481        |
| Total România            | 21.935.704       | rândul TOTAL |

## insse-tempo — Populația pe localitate și an (INS TEMPO, POP107D)

Pagina: <http://statistici.insse.ro:8077/tempo-online/> → tabelul POP107D („Populația după
domiciliu la 1 ianuarie, pe grupe de vârstă, sexe, județe și localități”), toate vârstele,
ambele sexe.

| Ce                          | Pe site (pagina localității)   | În TEMPO |
| --------------------------- | ------------------------------ | -------- |
| Alba Iulia, 1 ianuarie 2025 | 74.219 locuitori               | 74219    |
| Alba Iulia, 1 ianuarie 2021 | 74.704 locuitori               | 74704    |
| București, 1 ianuarie 2025  | 2.124.150 (folosit pentru PMB) | 2124150  |

Sectoarele Bucureștiului nu au serie în TEMPO; pentru ele site-ul folosește fișierul MDLPA
și spune asta.

## ted-ro — Anunțurile de atribuire TED

Căutare: <https://ted.europa.eu/ro/search> cu țara cumpărătorului România, tipul
„Anunț de atribuire a contractului”, data publicării într-un an.

| Ce                                       | Pe site                      | În TED                           |
| ---------------------------------------- | ---------------------------- | -------------------------------- |
| Anunțuri de atribuire în 2025            | 24.505                       | numărul de rezultate al căutării |
| Anunțul 351336-2025 (CNAIR)              | 6,6 mld. lei                 | „Valoarea totală a contractului” |
| Un câștigător cu CUI în mai multe loturi | CUI-ul, numele din alt anunț | lista de câștigători din anunț   |

De verificat și: că plafonul acordurilor-cadru (BT-118) nu e prezentat ca plată; că
valorile foarte mari (de exemplu cele ale Sectorului 4) sunt chiar cele din anunț.

## Indicatori sociali Eurostat (`eurostat-indicatori`)

Pentru fiecare indicator, deschide setul la Eurostat și compară cu pagina de pe site (România, ultimul an):

- AROPE: `ilc_peps01n`, unitate PC, toată populația, ambele sexe.
- Rata riscului de sărăcie: `ilc_li02`, sub 60 % din mediană (B_60, MED_EI), toată populația.
- Cheltuieli totale de sănătate: `hlth_sha11_hf`, % din PIB, toate schemele (TOT_HF).
- Părăsirea timpurie a școlii: `edat_lfse_14`, 18–24 de ani, toată populația (POP).
- Pensii și bătrânețe: `gov_10a_exp`, GF1002, administrația publică (S13), % din PIB.

Dacă toate cinci coincid, setează `verifiedAt` și statusul `activ` pentru sursă.

## Publicarea automată a instantaneelor (din 12.12.2026)

Verificarea de mai sus privește **sursa** (`verifiedAt`). Instantaneele noi ale unei surse se
publică după o clasificare automată a riscului (`tools/revizie/clasifica.mjs`):

| Nivel  | Când                                                                                                                      | Ce se întâmplă                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| verde  | contractul de date și testele trec; nicio anomalie nouă față de main                                                      | publicat direct pe `main`, apoi pe site                                                                                                                 |
| risc   | avertismente noi în prerevizie, valori care dispar, scăderi de rânduri peste 5%, câmpuri sau adresă schimbate, fișier nou | PR `date-de-verificat` cu motivele și lista de verificat; se publică doar după comentariul `/aproba` al unui mentenant (`/respinge <motiv>` îl închide) |
| blocat | JSON invalid, schema nu trece, valori imposibile, scădere de peste 50%, sursa schimbată                                   | nimic publicat; problemă `date-automat` cu jurnalul                                                                                                     |

Un instantaneu dintr-o sursă neverificată, chiar publicat automat, apare doar în versiunea de
previzualizare. Aprobarea unui PR de date nu marchează sursa ca verificată.
