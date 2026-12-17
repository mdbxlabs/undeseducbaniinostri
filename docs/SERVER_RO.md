# Serverul din România (site + runner GitHub Actions)

## De ce

Câteva surse oficiale refuză conexiunile din afara României sau din centre de date
străine: Portalul legislativ (legislatie.just.ro), Camera Deputaților (cdep.ro),
data.gov.ro. Curtea Constituțională (ccr.ro) răspunde doar pe IPv6. Nu ocolim aceste
restricții: rulăm descărcările de pe un server **din România**, ca orice cetățean.

Același server găzduiește și site-ul, cu Dokploy ([HOSTING.md](HOSTING.md)). Runner-ul
GitHub Actions de aici pornește doar descărcările programate ale acestor surse, apoi publică
rezultatele pe ramura `date`, ca toate celelalte ETL-uri.

## Ce trebuie cumpărat

| Cerință            | Valoare                       | De ce                                                |
| ------------------ | ----------------------------- | ---------------------------------------------------- |
| Locație            | centru de date în România     | condiția pentru sursele de mai sus                   |
| Sistem             | Ubuntu 24.04 LTS              | scriptul de instalare e testat pe el                 |
| Procesor / memorie | 2 vCPU, 4 GB RAM (+2 GB swap) | site, Dokploy și ETL; build-ul se face pe GitHub     |
| Disc               | 40 GB NVMe                    | fișierele brute rămân pe ramura `date`, nu pe server |
| Rețea              | IPv4 **și IPv6**              | ccr.ro are doar adresă IPv6                          |
| Facturare          | lunară, fără contract lung    | ca să putem renunța ușor                             |

Ales pe 17.12.2026: TinyServers, planul de 2 vCPU / 4 GB / 40 GB NVMe, în România.
Dacă memoria sau discul devin strâmte, se trece la planul de 8 GB al aceluiași furnizor.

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

4. Scriptul afișează la final ce surse răspund de pe server și dacă IPv6 funcționează.
5. În GitHub → Actions → „Sondă surse (runner România)” → **Run workflow**.

## Siguranță

- Runner-ul rulează sub un utilizator fără drepturi de administrator.
- Utilizatorul runner-ului **nu** e în grupul `docker`: nu poate atinge site-ul sau Dokploy.
- Firewall-ul permite intrare doar pe SSH, 80 și 443 (site-ul).
- Repository-ul e public, deci workflow-urile cu eticheta `ro` pornesc doar programat sau
  manual (niciodată `pull_request`), iar în Settings → Actions se cere aprobarea pentru
  contribuțiile din fork-uri.
- Actualizările de securitate ale sistemului se instalează automat.
