# Vocabular controlat

Ultima actualizare: 2026-12-11.

Acest fișier fixează cuvintele pe care site-ul le folosește constant despre banii publici.
Pentru fiecare termen dăm forma canonică în română, o definiție pe o propoziție și formularea de evitat („nu spune”).
Fiecare intrare indică sursa din repo. Unde repo-ul nu definește un termen, scriem
„de definit de mentenant” și nu inventăm o definiție.

Reguli care stau în spatele vocabularului (`docs/PRINCIPII.md`): măsuri diferite nu se
adună și nu se confundă; lipsa nu este zero; banii sunt text zecimal exact; un semnal nu
este o vină.

## Bani: angajamente, plăți, credite

### angajament

- **Română:** angajament (plural: angajamente)
- **Definiție:** de definit de mentenant. Repo-ul îl numește doar ca măsură separată de plăți și de credite.
- **Nu spune:** „cheltuit”. În site, „a cheltuit” înseamnă execuție, adică bani plătiți.
- **Sursă:** `PRINCIPII.md` (punctul 3).

### plată

- **Română:** plată (plural: plăți)
- **Definiție:** suma efectiv plătită într-un an; nu este valoarea unui contract, a unui anunț sau plafonul unui acord-cadru.
- **Nu spune:** „valoarea contractului” sau „suma aprobată” pentru o plată.
- **Sursă:** `PRINCIPII.md` (punctul 3); `ro.json` `method_p_compare`, `proc_limits_body`, `funds_ref`.

### credit bugetar

- **Română:** credit bugetar. Repo-ul vorbește despre „credite inițiale” și „credite definitive”.
- **Definiție:** de definit de mentenant. Repo-ul le tratează ca măsuri separate, fără să le definească.
- **Nu spune:** „buget” sau „sumă aprobată” fără să precizezi dacă e inițial sau definitiv.
- **Sursă:** `PRINCIPII.md` (punctul 3).

### execuție bugetară

- **Română:** execuție bugetară
- **Definiție:** ce a încasat și ce a cheltuit statul într-o perioadă, lună de lună, după datele Ministerului Finanțelor.
- **Nu spune:** „bugetul anului” pentru execuție; un buget aprobat nu este execuție. Cifrele de execuție sunt provizorii și pot fi revizuite.
- **Sursă:** `ro.json` `exec_lede`, `exec_limits_body`.

### buget general consolidat, buget agregat

- **Română:** buget general consolidat (denumirea fișierului Ministerului Finanțelor); buget agregat (nu apare în repo)
- **Definiție:** pentru consolidat, de definit de mentenant (repo-ul folosește doar denumirea fișierului MF). Pentru agregat, de definit de mentenant.
- **Nu spune:** „buget agregat” ca sinonim pentru consolidat, până nu e definit. Nu spune că deficitul în bani al MF este același cu deficitul Eurostat.
- **Sursă:** `docs/VERIFICARE.md` (secțiunea mf-executie-bgc); `ro.json` `exec_limits_body`, `budget_limits_body`.

### cash (în bani)

- **Română:** în bani (cash)
- **Definiție:** cifre ale încasărilor și plăților efective, nu ale angajamentelor sau ale calculului după SEC 2010.
- **Nu spune:** „deficitul” fără să precizezi „în bani” sau „SEC 2010”.
- **Sursă:** `ro.json` `exec_limits_body`, `loc_limits_body`.

## Venituri și transferuri

### venituri proprii

- **Română:** venituri proprii
- **Definiție:** veniturile unei unități administrativ-teritoriale care vin din taxe locale și din cote din impozitul pe venit.
- **Nu spune:** „venituri locale” pentru totalul veniturilor; nu spune „bani de la stat” pentru venituri proprii.
- **Notă de cod:** antetul coloanei „venituri proprii” din fișierele MDLPA poartă din greșeală codul 48.02 (vezi `docs/DECIZII.md`, rândul 10); noi o citim după poziție și o păstrăm sub codul corect 49.90. În ETL, `venituri.48.02` înseamnă altceva: banii UE din cadrul financiar 2021-2027.
- **Sursă:** `ro.json` `loc_detail_own`, `ind_proprii_loc`; `docs/DECIZII.md` (rând 10).

### cote defalcate din impozitul pe venit

- **Română:** repo-ul folosește „cote din impozitul pe venit”. Termenul „cote defalcate” nu apare.
- **Definiție:** de definit de mentenant. Repo-ul le numără în veniturile proprii ale primăriei.
- **Nu spune:** „cote defalcate” fără explicație; nu le spune „transferuri”, pentru că repo-ul le include la venituri proprii.
- **Sursă:** `ro.json` `loc_detail_own`.

### transferuri

- **Română:** transferuri (în repo: „Alte transferuri”, „Subvenții”, „Asistență socială”)
- **Definiție:** de definit de mentenant. Repo-ul le folosește doar ca rânduri ale raportului MF.
- **Nu spune:** „alte transferuri” ca sinonim pentru „alte cheltuieli”. Sunt rânduri diferite (`line_alte_transferuri` și `line_alte_cheltuieli`).
- **Sursă:** `ro.json` `line_alte_transferuri`, `line_subventii`, `line_alte_cheltuieli`.

## Funcții, comparații și indicatori

### funcție (COFOG)

- **Română:** funcție; clasificarea COFOG, coduri GF01–GF10
- **Definiție:** clasificarea cheltuielilor administrației publice pe funcții (de exemplu sănătate, învățământ, apărare), după standardul COFOG.
- **Nu spune:** „minister” sau „primărie”: cifrele pe funcții nu coboară la nivel de minister sau primărie.
- **De verificat:** repo-ul nu spune că bugetele locale, cu codurile 65.02 etc., folosesc COFOG.
- **Sursă:** `ro.json` `cofog_*`, `budget_source_body`, `budget_limits_body`, `fn_*`.

### PPS (standarde de putere de cumpărare)

- **Română:** PPS, standarde de putere de cumpărare
- **Definiție:** unitate care face comparabilă valoarea producției pe locuitor între țări cu prețuri diferite.
- **Nu spune:** „lei” sau „euro” pentru PPS; nu spune că e venitul unei persoane.
- **Sursă:** `ro.json` `soc_pil_locuitor_note`.

### AROPE

- **Română:** AROPE (persoane în risc de sărăcie sau excluziune socială)
- **Definiție:** procentul din populație aflat în cel puțin una dintre situațiile: venit sub pragul de sărăcie, privare materială și socială severă, sau gospodărie cu intensitate foarte redusă a muncii.
- **Nu spune:** „rata sărăciei” sau „rata riscului de sărăcie”; acela e alt indicator (`soc_risc_saracie_title`).
- **Sursă:** `ro.json` `soc_arope_note`; `docs/VERIFICARE.md` (indicatori sociali).

### IAPC (HICP)

- **Română:** IAPC (indicele armonizat al prețurilor de consum)
- **Definiție:** variația prețurilor coșului de consum, toate categoriile; arată cât s-au scumpit bunurile în medie, nu prețul unui produs.
- **Nu spune:** „prețul unui produs” sau „IPC” (repo-ul folosește doar IAPC).
- **Sursă:** `ro.json` `soc_inflatie_note`, `rec_inflatie_lunara_note`.

### lei pe locuitor

- **Română:** lei pe locuitor
- **Definiție:** suma împărțită la populația după domiciliu, la 1 ianuarie a aceluiași an, în lei curenți.
- **Nu spune:** „persoane care locuiesc efectiv acolo”, pentru că populația după domiciliu poate fi mai mare; nu spune „ajustat cu inflația”, pentru că sumele nu sunt ajustate.
- **Sursă:** `ro.json` `method_p_per_capita`, `loc_limits_body`.

### mediană

- **Română:** mediana
- **Definiție:** valoarea din mijlocul unui șir ordonat de valori. Repo-ul spune doar că se calculează din localitățile care au date; formularea completă este de definit de mentenant.
- **Nu spune:** „media” pentru o mediană. „Media UE” din site este un alt lucru și nu e o mediană.
- **Sursă:** `ro.json` `peers_note`, `loc_functions_note`, `soc_risc_saracie_note`.

### interval mijlociu (percentilele 25–75)

- **Română:** interval mijlociu (percentilele 25 – 75)
- **Definiție:** intervalul dintre percentilele 25 și 75 ale unui grup de localități, adică mijlocul grupului; o valoare în afara lui nu e neapărat greșită.
- **Nu spune:** „interval normal”, „interval bun” sau „corect”. Repo-ul spune că nu e un clasament și nu arată dacă o cifră e bună sau rea.
- **Sursă:** `ro.json` `peers_col_range`, `peers_note`.

## Date lipsă, instantanee, surse

### fără date (NULL, nu zero)

- **Română:** fără date; în interfață apare și „lipsă” (`budget_missing`)
- **Definiție:** o valoare care nu există în sursă rămâne `NULL` și se afișează ca lipsă; nu devine zero.
- **Nu spune:** „0”, „zero” sau „nu s-a cheltuit nimic”. Dacă o sursă nu a răspuns, nu spune „nu există”: rămâne o chitanță cu eroare (de exemplu, lunile lipsă din `proc_missing_months`).
- **Sursă:** `PRINCIPII.md` (punctul 4, 7); `ro.json` `proc_missing_months`; `docs/ASISTENT.md`.

### instantaneu

- **Română:** instantaneu (fișierul compact cu datele pentru site)
- **Definiție:** fișierul compact cu datele unei surse, citit de site din `apps/web/src/data/*.json`, care ajunge pe site printr-un PR acceptat de un om.
- **Nu spune:** „baza de date”, pentru că site-ul citește fișiere JSON, nu o bază de date; nu spune „date în timp real”.
- **Sursă:** `docs/ARHITECTURA.md` (fluxul datelor reale); `docs/AUTOMATIZARE.md` (prerevizia datelor).

### sursă verificată / neverificată

- **Română:** sursă verificată; sursă neverificată încă
- **Definiție:** o sursă este verificată când un om a comparat câteva cifre de pe site cu sursa oficială; abia atunci trece în stare activă, cu `verifiedAt`.
- **Nu spune:** „verificat” pentru o descărcare sau pentru verificarea automată. Textele spun „descărcate și verificate automat, dar sursa nu a fost încă verificată de un om”. Nu spune „sursă nesigură” pentru o sursă neverificată: înseamnă doar că un om nu a comparat încă cifrele.
- **Sursă:** `docs/VERIFICARE.md` (început); `AGENTS.md`; `ro.json` `proc_unverified_body`, `budget_unverified_body`.

### previzualizare

- **Română:** previzualizare
- **Definiție:** cifre dintr-o sursă neverificată, afișate doar în versiunea de test (`VITE_PREVIEW=1`), cu banda „Previzualizare”; în versiunea publică nu apar.
- **Nu spune:** „date oficiale” sau „cifre finale”; nu spune „publicat” pentru o previzualizare.
- **Sursă:** `docs/RELEASE.md`; `docs/ARHITECTURA.md` (rulare și publicare); `ro.json` `budget_preview_banner`.

## Semnale și achiziții

### semnal

- **Română:** semnal
- **Definiție:** o valoare care iese din tipar și arată unde merită uitat mai atent; nu dovedește risipă, fraudă sau vină.
- **Nu spune:** „abatere”, „fraudă”, „risipă” sau „greșeală” pentru un semnal.
- **Sursă:** `ro.json` `method_p_signals`, `chk_signals_note`.

### valoare anunțată (contract)

- **Română:** valoare anunțată
- **Definiție:** valoarea scrisă de cumpărător în anunțul de atribuire; TED nu o verifică și nu este suma plătită.
- **Nu spune:** „cheltuit” sau „plătit” pentru valoarea anunțată.
- **Sursă:** `ro.json` `proc_largest_note`, `proc_limits_body`.

### acord-cadru (plafon)

- **Română:** acord-cadru, plafon
- **Definiție:** plafonul este suma cea mai mare care s-ar putea cheltui, nu o plată; nu se adună la valoarea contractelor.
- **Nu spune:** „valoare” sau „plată” pentru plafon.
- **Sursă:** `ro.json` `proc_summary_framework`, `method_p_procurement`.

## Definiții publicate pe site (de confirmat de un jurist)

Textele de mai jos sunt cele afișate în `/glosar`, scrise după Legea 500/2002 privind finanțele publice
(art. 2) și revizuite de un model mai puternic, fără acces la textul consolidat al legii. Un om trebuie
să le verifice față de legea în vigoare (numerele articolelor, lista bugetelor componente, Legea 273/2006
pentru bugetele locale) înainte de lansare.

- **angajament:** obligație de plată asumată printr-un act juridic (contract, comandă, act administrativ etc.), în limita creditelor aprobate; plățile sting angajamente deja asumate; nu se adună cu plățile.
- **credit bugetar:** limita maximă până la care o instituție poate face plăți în anul bugetar; „inițial” din bugetul aprobat, „definitiv” cu rectificări, virări de credite și alocări din fondul de rezervă. Un „credit de angajament” e o măsură distinctă și nu se adună cu creditul bugetar.
- **execuție bugetară:** încasarea veniturilor și efectuarea cheltuielilor; pe site, venituri încasate și plăți efectuate într-o perioadă.
- **buget general consolidat:** bugetele publice adunate fără transferurile dintre ele. Nu afirmăm nimic despre companiile de stat (Eurostat reclasifică unele în administrația publică).
