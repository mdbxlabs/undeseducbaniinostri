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

| Nivel | Când                                                                                                      | Ce se întâmplă                                                                    |
| ----- | --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| verde | cel puțin 10 celule identice, nicio diferență, licență cunoscută (CC BY 4.0, CC0), domeniu oficial        | sursa devine `activ`, `verifiedBy: "automat"`; pe site scrie „verificată automat” |
| gri   | licență „de verificat”, celule nedescărcate, prea puține celule, date revizuite de sursă după instantaneu | nimic nu se schimbă; problemă `de-verificat-om` cu motivele                       |
| roșu  | o valoare diferă de sursa oficială fără o revizie care s-o explice, sau lipsește la sursă                 | o sursă activă revine `in-lucru` (cifrele dispar); problemă `date-gresite`        |

O verificare umană (`verifiedBy: "om"`) nu e înlocuită de una automată, dar un roșu o
dezactivează. Rapoartele, cu fiecare celulă comparată, sunt în `docs/verificari/`.

Surse cu verificator automat: `eurostat-cofog`, `eurostat-datorie`, `eurostat-indicatori`,
`eurostat-recente`. Restul se verifică de un om, după tabelele de mai jos, până primesc
verificatorul lor.

## Verificarea de către un om

Pentru sursele fără verificator sau în zona gri: durează 5–10 minute pe sursă.

Pentru fiecare sursă de mai jos:

1. Deschide pagina oficială și caută cifrele din tabel.
2. Dacă se potrivesc, verifică și licența / condițiile de reutilizare.
3. În `packages/registry/sources.json`, la sursa respectivă, pune
   `"status": "activ"`, `"verifiedAt": "AAAA-LL-ZZ"` (data verificării) și `"verifiedBy": "om"`.
   Sau scrie-i lui Claude „sursa X e verificată”.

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

Verificarea de mai sus privește **sursa** (`verifiedAt`) și rămâne umană. Instantaneele noi ale
unei surse se publică după o clasificare automată a riscului (`tools/revizie/clasifica.mjs`):

| Nivel  | Când                                                                                                                      | Ce se întâmplă                                                                                                                                          |
| ------ | ------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| verde  | contractul de date și testele trec; nicio anomalie nouă față de main                                                      | publicat direct pe `main`, apoi pe site                                                                                                                 |
| risc   | avertismente noi în prerevizie, valori care dispar, scăderi de rânduri peste 5%, câmpuri sau adresă schimbate, fișier nou | PR `date-de-verificat` cu motivele și lista de verificat; se publică doar după comentariul `/aproba` al unui mentenant (`/respinge <motiv>` îl închide) |
| blocat | JSON invalid, schema nu trece, valori imposibile, scădere de peste 50%, sursa schimbată                                   | nimic publicat; problemă `date-automat` cu jurnalul                                                                                                     |

Un instantaneu dintr-o sursă neverificată, chiar publicat automat, apare doar în versiunea de
previzualizare. Aprobarea unui PR de date nu marchează sursa ca verificată.
