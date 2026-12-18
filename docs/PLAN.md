# Plan

## Până la 31 decembrie 2026

- [x] Monorepo, CI, design system, registrul surselor
- [x] Schema bazei de date: chitanțe, UAT, instituții, execuție bugetară, COFOG
- [x] ETL: registrul descărcărilor + Eurostat COFOG (cu teste)
- [x] Sondă prin GitHub Actions pentru sursele românești (ramura `date`)
- [x] Pagina „Bugetul pe funcții” (Eurostat COFOG, cu media UE și țări vecine)
- [x] Pagina „Execuția bugetului” (MF, lunar, feb. 2024 – oct. 2026)
- [x] Lista entităților publice (MF) și pagina de căutare
- [ ] Verificarea umană a surselor (docs/VERIFICARE.md) — necesară înainte de publicare
- [x] Bugetele locale pe UAT (DPFBL/MDLPA, 2021–2025), hartă pe județe, pe locuitor cu
      populația INS de la 1 ianuarie a fiecărui an (TEMPO POP107D)
- [ ] Bugetele locale 2015–2020: citite de ETL, nepublicate încă. Codul greșit din antetul
      coloanei „venituri proprii” (48.02) e același și în 2021–2024, deci anii sunt comparabili;
      de verificat de un om doar Suceava și Giurgiu 2017 și rândurile goale din Arad 2020
- [x] TED: anunțurile de atribuire 2024–2026 (73.076), pagina Achiziții
- [ ] SICAP (achizițiile sub pragurile UE): data.gov.ro nu răspunde din GitHub Actions
- [ ] ONRC + ANAF: firme
- [x] Senat: fișele inițiativelor legislative, pagina Legi
- [ ] Camera Deputaților (voturi nominale): cdep.ro nu răspunde din GitHub Actions
- [x] Motorul de verificare a legilor (structură, trimiteri, modificări, controale), cu teste
- [ ] Legi: corpus din Portalul legislativ (legislatie.just.ro nu răspunde din GitHub Actions)
- [x] Server MCP (doar citire)
- [x] Teste în browser și de accesibilitate (Playwright + axe) în CI
- [ ] Publicare: domeniu, server (vezi docs/HOSTING.md)

## Ianuarie 2027 și după

- Dubluri și contradicții între legi (embeddings + model, cu revizuire umană)
- Voturi din Parlament, declarații de avere (împreună cu Code for Romania), fonduri UE
- Legătura legi ↔ bani: fișa financiară a unei legi față de execuția reală

## Accesul la surse (stare la 10.12.2026)

Verificat din GitHub Actions (servere în SUA/UE, fără IP românesc):

| Sursă                                    | Acces                            | Ce înseamnă                                        |
| ---------------------------------------- | -------------------------------- | -------------------------------------------------- |
| Eurostat, GISCO, TED                     | da                               | folosite deja                                      |
| mfinante.gov.ro, extranet ANAF (liste)   | da                               | folosite deja                                      |
| dpfbl.mdlpa.ro                           | da (lanț TLS completat prin AIA) | folosit deja                                       |
| statistici.insse.ro (TEMPO)              | da                               | formatul cererilor încă necunoscut                 |
| monitoruloficial.ro, senat.ro            | da                               | de decis cum le folosim (vezi mai jos)             |
| Forexebug pe entitate                    | doar cu cod de siguranță         | nu îl ocolim; alternativ: cerere pe Legea 544/2001 |
| legislatie.just.ro, cdep.ro, data.gov.ro | refuză conexiunea                | e nevoie de un server cu IP din România            |
| ccr.ro                                   | doar IPv6                        | e nevoie de un runner cu IPv6                      |

**Decizie necesară pentru modulul de legi:** sursa recomandată este serviciul web gratuit
al Portalului legislativ (legislatie.just.ro), făcut pentru reutilizare. Necesită un runner
GitHub găzduit în România (un VPS mic) sau acordul Ministerului Justiției. Monitorul Oficial
e accesibil, dar baza lui de date poate fi protejată de dreptul _sui generis_ asupra bazelor
de date: nu o extragem sistematic fără o decizie explicită.
