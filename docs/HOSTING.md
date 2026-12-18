# Găzduirea

Totul stă pe **un singur VPS din România** (TinyServers, 2 vCPU, 4 GB RAM, 40 GB NVMe, Ubuntu
24.04, IPv4 și IPv6), administrat cu Dokploy. Imaginea Docker se construiește pe runner-ele GitHub
și se publică în GitHub Container Registry; serverul doar o descarcă și o pornește.

```
push pe main ──► GitHub Actions: CI + „Imaginea site-ului” ──► ghcr.io/mdbxlabs/undeseducbaniinostri:main
                                                                          │
                                         webhook Dokploy (DOKPLOY_DEPLOY_URL) ◄┘
                                                  │
VPS România: Dokploy (Traefik, HTTPS) ──► containerul web (port 3000, volum /data)
             runner GitHub „ro” (utilizator fără Docker) ──► ETL-urile surselor românești, verificarea
```

## Ce rulează pe server

| Piesă           | Memorie aproximativă  | Note                                      |
| --------------- | --------------------- | ----------------------------------------- |
| Dokploy+Traefik | ~600 MB               | proxy, HTTPS Let's Encrypt, publicare     |
| Site (`web-ro`) | 200–400 MB            | limită setată în Dokploy: 768 MB          |
| Runner `ro`     | ~150 MB, vârfuri 1 GB | doar când rulează un job programat        |
| Swap            | 2 GB                  | plasă pentru vârfuri, nu memorie de lucru |

Dacă memoria sau discul devin strâmte, se trece la planul de 8 GB al aceluiași furnizor.

## Pregătirea serverului (o singură dată, ca root)

```bash
# actualizări automate, firewall, swap
apt-get update && apt-get -y upgrade && apt-get -y install unattended-upgrades ufw
ufw default deny incoming && ufw default allow outgoing
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw --force enable
fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
echo '/swapfile none swap sw 0 0' >> /etc/fstab
sysctl -w vm.swappiness=10 && echo 'vm.swappiness=10' > /etc/sysctl.d/99-swap.conf

# Dokploy
curl -sSL https://dokploy.com/install.sh | sh

# curățenia imaginilor Docker vechi, săptămânal (discul are 40 GB)
echo '0 4 * * 0 root docker system prune -af --filter "until=168h" >/dev/null' > /etc/cron.d/docker-prune
```

Panoul Dokploy ascultă pe portul 3000 și nu se deschide în firewall: se intră prin tunel SSH
(`ssh -L 3000:localhost:3000 root@server`) sau printr-un domeniu cu HTTPS configurat în Dokploy.

## Site-ul în Dokploy

1. Aplicație cu sursa **Docker**: imaginea `ghcr.io/mdbxlabs/undeseducbaniinostri:main`
   (pachet public, fără autentificare la registry).
2. Variabile de mediu: `NODE_ENV=production`; pentru Ban, `ANTHROPIC_API_KEY` și restul din
   [ASISTENT.md](ASISTENT.md).
3. Volum numit montat pe `/data` (contoarele zilnice ale asistentului).
4. Limită de memorie: 768 MB.
5. Domeniu: `undeseducbaniinostri.ro`, portul containerului 3000, HTTPS cu Let's Encrypt;
   `www.undeseducbaniinostri.ro` redirecționează spre domeniul fără `www`.
6. Publicare automată: adresa webhook-ului din Dokploy (Deployments) se pune în GitHub → Settings
   → Secrets → Actions, cu numele `DOKPLOY_DEPLOY_URL`. Fără ea, fiecare imagine nouă se pornește
   manual cu Deploy în Dokploy.
7. Verificare: `https://undeseducbaniinostri.ro/api/health` răspunde `ok`.

### Opțiuni de build

Se setează în GitHub → Settings → Variables → Actions, pentru că imaginea se construiește acolo.
Nu sunt secrete: ajung în JavaScript-ul public.

| Variabilă                | Rol                                                                                             |
| ------------------------ | ----------------------------------------------------------------------------------------------- |
| `VITE_PREVIEW`           | `1` arată și sursele neverificate, cu banda „Previzualizare”. Gol în producție.                 |
| `VITE_NEWSLETTER_ACTION` | adresa la care formularul de pe `/sustine` trimite e-mailul (de exemplu un formular Buttondown) |
| `VITE_DONATE_URL`        | pagina de donații de pe `/sustine`                                                              |

Fără ultimele două, butoanele lipsesc. Regula de independență, scrisă și pe pagină: proiectul nu
acceptă bani de la partide, de la instituțiile analizate sau de la firmele din contractele afișate.

## Runner-ul din România

Câteva surse refuză conexiunile din afara României: Portalul legislativ, Camera Deputaților,
data.gov.ro. Curtea Constituțională răspunde doar pe IPv6. Restricțiile nu se ocolesc: ETL-urile
acestor surse rulează pe un runner GitHub instalat pe același server.

Instalare, ca root:

```bash
git clone https://github.com/mdbxlabs/undeseducbaniinostri.git /tmp/udbn
export GH_REPO=mdbxlabs/undeseducbaniinostri
export GH_RUNNER_TOKEN=<token din Settings → Actions → Runners → New self-hosted runner>
bash /tmp/udbn/infra/runner-ro/setup.sh
```

Scriptul afișează la final ce surse răspund de pe server și dacă IPv6 funcționează. Sondele se
rulează din GitHub → Actions → „Sondă surse (runner România)”.

Siguranță:

- runner-ul rulează sub un utilizator fără drepturi de administrator și în afara grupului
  `docker`, deci nu poate atinge site-ul sau Dokploy;
- depozitul e public, deci workflow-urile cu eticheta `ro` pornesc doar programat sau manual,
  niciodată pe `pull_request`; contribuțiile din fork-uri cer aprobare (Settings → Actions);
- există un singur runner `ro`, deci joburile lui rulează pe rând.

## Domeniul și Cloudflare

- `undeseducbaniinostri.ro`: înregistrări A și AAAA către server.
- Vechiul `undesaducbaniinostri.ro` redirecționează 301 către domeniul nou.
- Cu proxy-ul Cloudflare activ: SSL „Full (strict)”, „Always Use HTTPS” și, pentru Ban,
  `ASSISTANT_IP_HEADER=cf-connecting-ip`. Setările de cache sunt în [PERFORMANTA.md](PERFORMANTA.md).

## Copii de siguranță

Site-ul nu ține date care nu se pot reface: codul și instantaneele sunt în Git, imaginea în
registry. Pe server se pierd doar setările Dokploy și contoarele asistentului; setările Dokploy se
exportă după fiecare schimbare.
