# Decizii

Starea la 18.12.2026.

## Luate

| #   | Decizie                        | Ce s-a hotărât                                                                                                                                                                                                  | Data       |
| --- | ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | Verificarea surselor           | verificare automată cu punctaj: verde activează, gri decide un om, roșu dezactivează ([VERIFICARE.md](VERIFICARE.md))                                                                                           | 18.12.2026 |
| 2   | Server în România              | un server în România, cu runner-ul `ro` pentru sursele care răspund doar de acolo                                                                                                                               | 17.12.2026 |
| 3   | Găzduirea site-ului            | pe același server, cu Dokploy; imaginea se construiește pe GitHub                                                                                                                                               | 17.12.2026 |
| 4   | Domeniul                       | `undeseducbaniinostri.ro`; vechiul `undesaducbaniinostri.ro` redirecționează                                                                                                                                    | 17.12.2026 |
| 5   | Licența codului                | AGPL-3.0-or-later, plus [COMMERCIAL.md](COMMERCIAL.md)                                                                                                                                                          | 17.12.2026 |
| 6   | Monitorul Oficial              | baza lui de date nu se extrage sistematic; textele legilor vin din Portalul legislativ                                                                                                                          | 10.12.2026 |
| 8   | Depozit public                 | public; CI și imaginea pe runner-ele GitHub, runner-ul `ro` doar pe workflow-uri programate sau manuale, niciodată pe PR-uri                                                                                    | 17.12.2026 |
| 9   | PR-uri automate cu date        | GitHub Actions poate deschide PR-uri; instantaneele cu risc ajung ca PR `date-de-verificat`                                                                                                                     | 12.12.2026 |
| 11  | Licența surselor la verificare | licența nu blochează publicarea; se notează temeiul: licența deschisă declarată sau, când lipsește, Legea 179/2022 și Decizia 2011/833/UE                                                                       | 18.12.2026 |
| 12  | Fără server de bază de date    | Postgres și Drizzle, nefolosite în producție, au fost eliminate (PR #86); site-ul citește instantanee JSON                                                                                                      | 18.12.2026 |
| 14  | Surse comunitare               | o sursă neoficială (OpenStreetMap) devine verde doar prin verificare încrucișată: fiecare celulă comparată cu o sursă oficială ([VERIFICARE.md](VERIFICARE.md#verificarea-încrucișată-din-20122026-decizia-14)) | 20.12.2026 |

## Deschise

| #   | Decizie                      | Recomandare                                                                                                                                                                                                                                        | Cine        |
| --- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| 7   | Datele Forexebug pe entitate | cerere pe Legea 544/2001 ([cereri/544-forexebug.md](cereri/544-forexebug.md))                                                                                                                                                                      | mentenantul |
| 10  | Bugetele locale 2015–2020    | anii sunt comparabili cu 2021–2024 (antetul cu codul greșit 48.02 apare în toți anii). De văzut de un om: Suceava 2017 (orașele adunate dau 938 mil. lei, totalul județului 185 mil.), Giurgiu 2017 (comunele), Arad 2020 (rânduri goale în sursă) | un om       |
| 13  | Arhiva pe termen lung        | codul e pregătit: originalele și tabelele Parquet se copiază într-un spațiu de stocare S3 ([ARHITECTURA.md](ARHITECTURA.md#arhiva)); lipsesc furnizorul, o copie independentă și secretele `ARHIVA_S3_*`                                           | mentenantul |

## 2026-12-20: politica surselor și conformitate

- Politica fiecărei surse stă în `packages/registry/politici.json`; ETL-ul și site-ul o aplică la fel. O sursă fără politică este refuzată, iar `unknown` se tratează ca interzis.
- Fără cookie-uri și fără analiză de trafic. Consimțământul explicit se cere înainte de prima întrebare către asistent și se ține doar în memoria paginii.
- Exporturile de date (API, MCP) respectă permisiunea `redistribute` și poartă manifest cu licență și amprentă.
- Identitatea titularului vine din configurare (`VITE_TITULAR_*`); `pnpm lansare` blochează lansarea cât timp lipsește.
- Cele de mai sus sunt decizii prudențiale, nu aviz juridic. Vezi `docs/legal/LEGAL-AUDIT.md`.
- Asistentul propriu al utilizatorului prin serverul MCP este canalul principal. Site-ul nu plătește inferența și nu primește abonamentul sau cheia utilizatorului.
- Furnizorii de modele sunt evidențiați în `packages/registry/ai-furnizori.json`; niciunul nu este activat. Un furnizor se activează doar cu verificare completă (acces din browser, păstrare, antrenare, regiune, adrese oficiale, dată). Abonamentele personale nu se folosesc prin autentificări neautorizate. Nu se adaugă un server intermediar dacă accesul din browser este blocat.
- Ban rămâne cu consimțământ explicit înainte de prima trimitere și marcat ca sistem de inteligență artificială.
