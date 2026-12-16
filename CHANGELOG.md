# Istoricul versiunilor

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
