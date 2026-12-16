# Securitate

## Cum raportezi o vulnerabilitate

Nu deschide o problemă publică pentru o vulnerabilitate încă necorectată. Folosește canalul privat
GitHub: [raportează o vulnerabilitate](https://github.com/mariusdanielbuzatu/undeseducbaniinostri/security/advisories/new).

Scrie ce parte a proiectului e afectată, ce trebuie să existe ca să se poată exploata, impactul,
pașii minimi de reproducere și, dacă ai, o idee de remediere. Nu include date personale, parole
sau informații obținute din sisteme care nu sunt ale tale. Nu testa pe serverul public mai mult
decât e nevoie ca să demonstrezi problema și nu încărca serverul.

Un răspuns de confirmare vine în cel mult 7 zile. Corectăm întâi, publicăm apoi, și te menționăm
în notele de versiune dacă dorești.

## Ce contează în mod special

- Asistentul **Ban** (instrucțiuni ascunse în date sau pagini, abuz de cheia de API, scurgeri din promptul de sistem).
- Suprafața **MCP** și API-urile `/api/*`: trebuie să rămână publice, fără stare, limitate și doar pentru citire.
- Descărcările din ETL (SSRF, fișiere neașteptate, redirecționări spre alte adrese).
- Injecții, scrieri neașteptate, variabile de mediu expuse, fluxuri GitHub cu drepturi prea mari, dependențe compromise.
- Orice cale prin care o sursă neverificată ajunge în producție fără banda „Previzualizare”.

## Ce nu e o vulnerabilitate

O cifră greșită sau o interpretare discutabilă fără impact de securitate se raportează ca problemă
obișnuită cu butonul „Semnalează o problemă” de pe site, atașând sursa oficială. Acel formular
creează o problemă **publică**: nu-l folosi pentru vulnerabilități.

## Versiuni

Se corectează doar ramura `main`. Proiectul e în versiune beta (`0.9.x`).
