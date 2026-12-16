# Serverul din România (runner GitHub Actions)

## De ce

Câteva surse oficiale refuză conexiunile din afara României sau din centre de date
străine: Portalul legislativ (legislatie.just.ro), Camera Deputaților (cdep.ro),
data.gov.ro. Curtea Constituțională (ccr.ro) răspunde doar pe IPv6. Nu ocolim aceste
restricții: rulăm descărcările de pe un server **din România**, ca orice cetățean.

Serverul **nu găzduiește site-ul**. Este doar un „runner” GitHub Actions: pornește
descărcările programate, apoi publică rezultatele pe ramura `date`, ca acum.

## Ce trebuie cumpărat

| Cerință            | Valoare                    | De ce                                                |
| ------------------ | -------------------------- | ---------------------------------------------------- |
| Locație            | centru de date în România  | condiția pentru sursele de mai sus                   |
| Sistem             | Ubuntu 24.04 LTS           | scriptul de instalare e testat pe el                 |
| Procesor / memorie | 2 vCPU, 4 GB RAM           | ETL-ul citește fișiere Excel de câțiva MB            |
| Disc               | 40–80 GB SSD               | fișierele brute rămân pe ramura `date`, nu pe server |
| Rețea              | IPv4 **și IPv6**           | ccr.ro are doar adresă IPv6                          |
| Facturare          | lunară, fără contract lung | ca să putem renunța ușor                             |

Ordinul de mărime al costului: câțiva euro până la circa 15 € pe lună pentru un
VPS de acest fel (de verificat la data cumpărării).

## Furnizori de verificat

Furnizori cu centre de date în România (lista e un punct de plecare; verifică
prețul, locația exactă a serverului, IPv6 și condițiile înainte de cumpărare):

- **M247** (București)
- **Zitec** (București)
- **ROMARG**
- **Hostico**

Întreabă explicit: „Serverul este fizic în România? Are adresă IPv6 publică?”

## Instalare (10 minute)

1. Cumpără VPS-ul cu Ubuntu 24.04 și adaugă-ți cheia SSH la creare.
2. În GitHub: **Settings → Actions → Runners → New self-hosted runner** și copiază
   tokenul de înregistrare (valabil o oră).
3. Pe server, ca root:

   ```bash
   git clone https://github.com/mariusdanielbuzatu/undeseducbaniinostri.git /tmp/udbn
   export GH_REPO=mariusdanielbuzatu/undeseducbaniinostri
   export GH_RUNNER_TOKEN=<tokenul de la pasul 2>
   bash /tmp/udbn/infra/runner-ro/setup.sh
   ```

   Pentru un repository privat, clonarea cere autentificare: poți copia doar fișierul
   `infra/runner-ro/setup.sh` pe server (de exemplu cu `scp`).

4. Scriptul afișează la final ce surse răspund de pe server și dacă IPv6 funcționează.
5. În GitHub → Actions → „Sondă surse (runner România)” → **Run workflow**.

## Siguranță

- Runner-ul rulează sub un utilizator fără drepturi de administrator.
- Firewall-ul permite intrare doar pe SSH; nu există servicii web pe server.
- Repository-ul e privat: nimeni din afară nu poate trimite cod care să ruleze pe server.
  **Dacă repository-ul devine public**, workflow-urile cu eticheta `ro` trebuie să
  rămână doar cu pornire manuală sau programată (niciodată `pull_request`), iar în
  Settings → Actions trebuie cerută aprobarea pentru contribuțiile din fork-uri.
- Actualizările de securitate ale sistemului se instalează automat.
