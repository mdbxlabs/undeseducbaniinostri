# Automatizarea

Datele se descarcă și se verifică prin cod determinist (ETL), nu printr-un model AI.
Instantaneele stau în Git (istoric, diferențe, revizie), fiecare descărcare are chitanța ei, iar
publicarea trece prin clasificarea de risc ([VERIFICARE.md](VERIFICARE.md)). Modelele AI vin după:
asistentul Ban explică datele, agenții de verificare propun corecturi în PR-uri.

## Piese

| Piesă                  | Ce face                                                                    | Unde                               |
| ---------------------- | -------------------------------------------------------------------------- | ---------------------------------- |
| ETL (`etl/`, Python)   | descarcă, verifică, scrie instantaneul și chitanța                         | GitHub Actions                     |
| `etl-*.yml`            | programul fiecărei surse, jurnalul, publicarea după risc                   | `ETL_RUNS_ON` sau runner `ro`      |
| `aproba-date.yml`      | publică un PR de date după `/aproba`, îl închide după `/respinge`          | runner GitHub                      |
| `verificare-surse.yml` | verificarea automată cu punctaj; singurul care scrie `verifiedAt`          | runner `ro` și `ETL_RUNS_ON`       |
| `paznic-date.yml`      | deschide o problemă cât timp un ETL nu mai reușește                        | `ETL_RUNS_ON`                      |
| `ci.yml`               | lint, tipuri, teste, build, browser, Docker                                | runner GitHub                      |
| `imagine.yml`          | construiește imaginea din `main` și o publică în GitHub Container Registry | runner GitHub                      |
| `agenti.yml`           | propune corecturi pentru problemele de date deschise de sistem             | alegerea pe GitHub, lucrul pe `ro` |
| Site și Ban            | pornesc imaginea                                                           | Dokploy, serverul din România      |

## Unde rulează joburile

Depozitul e public, deci CI, `aproba-date.yml` și construirea imaginii rulează mereu pe
runner-ele GitHub (`ubuntu-latest` scris în fișier). Un runner propriu nu rulează niciodată codul
unei cereri de modificare: oricine ar putea deschide una și ar executa cod pe server.

ETL-urile și paznicul citesc runner-ul din variabila de depozit `ETL_RUNS_ON` (Settings → Secrets and
variables → Actions → Variables), în JSON: implicit `"ubuntu-latest"`, iar pentru sursele care
răspund doar din România `["self-hosted","ro"]`.

## Agenți de verificare

`agenti.yml` rulează pe serverul din România și tratează problemele `de-verificat-om`,
`date-gresite` și `date-automat` deschise de sistem. Nu există cheie API în GitHub: autentificarea
agentului rămâne pe server, în contul runner-ului.

1. Alege o problemă deschisă de `github-actions[bot]`; textul unei persoane din afară nu ajunge
   niciodată la agent.
2. Pornește agentul pe ramura `agent/problema-N`, cu rețeta din `.claude/skills/`
   (`reteta-verificare-surse`, `reteta-sursa-cazuta`), fără token GitHub și fără rețea.
3. Rulează poarta `tools/agenti/verifica-diff.mjs`, care refuză `verifiedAt`, `verifiedBy`,
   `/aproba`, trecerea unei surse în `activ` și orice modificare în `.github/`, `infra/`,
   `.claude/` și `docs/verificari/`.
4. Dacă poarta trece, workflow-ul împinge ramura, deschide un PR care închide problema și pornește
   CI pe ramură; altfel lasă un comentariu cu motivul. O problemă are o singură încercare. PR-ul
   îl unește un om.

Instalare, o singură dată, ca root pe server: `bash infra/runner-ro/setup-agenti.sh`, apoi
autentificarea interactivă a agentului în contul runner-ului. Fără autentificare, workflow-ul
comentează pe problemă și se oprește fără eroare.

Agentul citește și editează fișiere și rulează `git` local, `uv run pytest` și `uv run ruff`; nu
are acces web, `gh` sau `git push`. Construirea site-ului rămâne în CI-ul GitHub, fiindcă serverul
găzduiește și site-ul.

## Prerevizia datelor

Fiecare instantaneu nou trece prin regulile automate din `tools/revizie/revizie-date.mjs`, fără
modele, rulate și în CI: valori imposibile (procente peste 100, sume negative, suma UE peste planul
total), salturi neobișnuite, valori dispărute, serii rămase în urmă, schimbări față de `main`.

Agentul local `revizor-date` (`.claude/agents/revizor-date.md`) verifică ce regulile nu pot
(unități, măsuri amestecate, `null` devenit 0, texte care afirmă mai mult decât datele) și scrie
un raport în `docs/revizii/`. Raportul e un ajutor, nu un verdict: nu compară cu sursa oficială.

## Ce nu folosim pentru date

- Un agent AI pentru descărcarea și transformarea datelor: fiecare cifră ar depinde de un model
  și fiecare rulare ar costa.
- Cron pe server fără jurnal public: nimeni nu ar vedea când o sursă cade.
