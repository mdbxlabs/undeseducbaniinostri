# Revizii de date

Fiecare instantaneu nou trece prin două filtre înainte să ajungă la omul care verifică sursa:

1. **Reguli automate** (`tools/revizie/revizie-date.mjs`, fără modele, rulează și în CI): valori
   imposibile (procente peste 100, sume negative, suma UE peste planul total), salturi
   neobișnuite, valori dispărute, serii rămase în urmă, schimbări față de `main`.
2. **Agentul `revizor-date`** (`.claude/agents/revizor-date.md`, model Haiku): citește
   regulile proiectului, verifică ce scriptul nu poate (unități, măsuri amestecate, `null`
   devenit 0, texte care afirmă mai mult decât datele) și scrie un raport aici.

Verificarea finală și trecerea unei surse în `activ` rămân la un om (`verifiedAt`).
Rapoartele sunt ajutor, nu verdict: nu compară cu sursa oficială.
