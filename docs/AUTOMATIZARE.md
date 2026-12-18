# Automatizarea: unde rulează fiecare lucru

Principiul, același ca la DoveVannoINostriSoldi: **datele se descarcă și se verifică prin cod
determinist (ETL), nu printr-un model AI.** Instantaneele stau în Git (istoric, diferențe,
revizie), fiecare descărcare are chitanța ei, publicarea trece prin clasificarea de risc
(`docs/VERIFICARE.md`). AI-ul (Claude, Ban) vine după: explică, verifică, deschide probleme.

## Piese

| Piesă                 | Ce face                                                                          | Unde                           |
| --------------------- | -------------------------------------------------------------------------------- | ------------------------------ |
| ETL (`etl/`, Python)  | descarcă, verifică, scrie instantaneul și chitanța                               | un runner GitHub Actions       |
| Fluxurile `etl-*.yml` | programul, jurnalul, publicarea cu risc                                          | GitHub Actions                 |
| `paznic-date.yml`     | o problemă deschisă cât timp un ETL nu mai reușește                              | GitHub Actions                 |
| CI (`ci.yml`)         | lint, tipuri, teste, build, browser, Docker                                      | GitHub Actions                 |
| Imaginea site-ului    | build Docker din `main`, publicată în GitHub Container Registry                  | GitHub Actions (`imagine.yml`) |
| Site                  | descarcă imaginea și o pornește                                                  | Dokploy pe serverul RO         |
| Ban (asistentul)      | răspunsuri din date, cu Mastra                                                   | în site, pe Dokploy            |
| Agenți de verificare  | citesc problemele deschise de sistem, caută cauza în cod, propun corecturi în PR | serverul RO (`agenti.yml`)     |

## Unde rulează joburile: o singură variabilă

Fluxurile citesc runner-ul din variabilele depozitului (Settings → Secrets and variables →
Actions → Variables), fără să schimbăm codul:

| Variabilă     | Implicit          | Exemple                                                                |
| ------------- | ----------------- | ---------------------------------------------------------------------- |
| `ETL_RUNS_ON` | `"ubuntu-latest"` | `["self-hosted","ro"]` (serverul din România), `["self-hosted","mac"]` |

Valoarea e JSON: un șir între ghilimele sau o listă de etichete.

**Depozitul fiind public, CI (`ci.yml`, `aproba-date.yml`) rulează mereu pe runner-ele GitHub (`ubuntu-latest` scris în fișier, fără variabilă).** Un
runner propriu nu are voie să ruleze codul unei cereri de modificare: oricine ar putea deschide
una și ar executa cod pe serverul nostru. `ETL_RUNS_ON` se schimbă doar pentru ETL-urile
programate ale surselor care răspund numai din România.

## Variantele, de la cea mai simplă

1. **Depozit public** (ca DoveVannoINostriSoldi), varianta aleasă pe 17.12.2026: GitHub Actions
   e gratuit și fără limită de minute pe runner-ele GitHub. CI, build-ul imaginii și ETL-urile
   surselor accesibile din străinătate rulează acolo.
2. **Runner propriu pe serverul din România** (`infra/runner-ro/setup.sh`): minutele pe
   runner-ele proprii nu se plătesc, iar sursele românești (legislatie.just.ro, data.gov.ro,
   cdep.ro, CNAIR) răspund doar de acolo. Se setează `ETL_RUNS_ON = ["self-hosted","ro"]`.
3. **Mac M1 de acasă ca runner suplimentar** (eticheta `mac`): bun pentru joburi grele
   (arhivele TED) și pentru agenții Claude. Are IP italian, deci nu înlocuiește serverul RO
   pentru sursele românești, și depinde de curent și internet acasă.
4. **Fără GitHub Actions** (doar dacă nu se poate altfel): job programat în Dokploy
   („Schedules”) care rulează ETL-ul într-un container și împinge instantaneul pe GitHub cu un
   token cu drepturi minime. Pierdem jurnalul și chitanțele din Actions și ținem un token pe
   server; de aceea nu e varianta preferată.

## Agenți de verificare

Workflow-ul `agenti.yml` (Agenți de verificare) rulează pe serverul din România și tratează problemele
`de-verificat-om`, `date-gresite` și `date-automat`, deschise de sistem. Nu există cheie API în GitHub:
autentificarea agentului rămâne pe server, în contul `runner`, făcută o singură dată de mentenant.

1. Alege o problemă deschisă de `github-actions[bot]`; textul unui străin nu ajunge niciodată la agent.
2. Pornește agentul pe ramura `agent/problema-N`, cu rețeta din `.claude/skills/`
   (`reteta-verificare-surse`, `reteta-sursa-cazuta`), fără token GitHub și fără rețea.
3. Rulează poarta `tools/agenti/verifica-diff.mjs`: refuză `verifiedAt`, `verifiedBy`, `/aproba`,
   trecerea unei surse în `activ` și orice modificare în `.github/`, `infra/`, `.claude/`,
   `docs/verificari/`.
4. Dacă poarta trece, workflow-ul împinge ramura și deschide un PR care închide problema; altfel lasă
   un comentariu cu motivul. O problemă are o singură încercare. PR-ul îl unește un om.

Instalare, o singură dată, ca root pe server: `bash infra/runner-ro/setup-agenti.sh`, apoi
`sudo -iu runner`, `claude`, `/login`, `/exit`. Fără autentificare, workflow-ul comentează pe problemă și
se oprește fără eroare.

Limite: agentul citește și editează fișiere și rulează `git` local, `uv run pytest` și `uv run ruff`;
nu are `curl`, `wget`, acces web, `gh` sau `git push`. Construirea site-ului (`pnpm verify`) rămâne în
CI-ul GitHub, fiindcă serverul găzduiește și site-ul. Un PR deschis cu `GITHUB_TOKEN` nu pornește CI
singur, deci workflow-ul îl pornește explicit pe ramură.

## Ce nu folosim pentru date

- **Mastra sau alt agent AI pentru descărcarea și transformarea datelor**: ar face fiecare cifră
  dependentă de un model și ar costa tokeni la fiecare rulare.
- **Cron pe un singur server fără jurnal public**: nimeni nu ar vedea când o sursă cade.

## Facturarea GitHub Actions

Pe un depozit privat, minutele gratuite ale runner-elor GitHub sunt limitate pe lună. Dacă
plata contului eșuează sau limita de cheltuieli e atinsă, joburile nu mai pornesc (așa s-a
întâmplat pe 13.12.2026). Cu runner propriu sau depozit public, problema dispare; contul
trebuie oricum să nu aibă plăți restante.
