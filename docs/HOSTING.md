# Unde găzduim site-ul

Totul stă pe **un singur VPS din România** (2 vCPU, 4 GB RAM, 40 GB NVMe, Ubuntu 24.04), cu
Dokploy. Build-ul nu se face pe server: imaginea Docker se construiește pe runner-ele GitHub
(gratuite, depozitul fiind public) și se publică în GitHub Container Registry. Serverul doar o
descarcă și o pornește.

```
push pe main ──▶ GitHub Actions: CI + „Imaginea site-ului” ──▶ ghcr.io/…/undeseducbaniinostri:main
                                                                          │
                                       webhook Dokploy (opțional) ◀───────┘
                                                  │
VPS România: Dokploy (Traefik, HTTPS) ──▶ containerul web (port 3000, volum /data)
             runner GitHub „ro” (utilizator fără Docker) ──▶ doar ETL-urile surselor românești
             Claude Code (utilizator separat)
```

## Ce rulează pe server

| Piesă           | Memorie aproximativă  | Note                                      |
| --------------- | --------------------- | ----------------------------------------- |
| Dokploy+Traefik | ~600 MB               | proxy, HTTPS Let's Encrypt, publicare     |
| Site (`web`)    | 200–400 MB            | limită setată în Dokploy: 768 MB          |
| Runner `ro`     | ~150 MB, vârfuri 1 GB | doar când rulează un ETL programat        |
| Claude Code     | ~300 MB               | doar cât lucrezi cu el                    |
| Swap            | 2 GB                  | plasă pentru vârfuri, nu memorie de lucru |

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

Panoul Dokploy ascultă pe portul 3000. Nu-l deschide în firewall: intri prin tunel SSH
(`ssh -L 3000:localhost:3000 root@server`) sau îi pui un domeniu cu HTTPS din Dokploy.

## Site-ul în Dokploy

1. Aplicație nouă, sursa **Docker**: imaginea `ghcr.io/mariusdanielbuzatu/undeseducbaniinostri:main`.
   Pachetul trebuie să fie public (GitHub → Packages → pachetul → Package settings →
   Change visibility). Atunci nu sunt necesare date de autentificare la registry.
2. Variabile de mediu: `NODE_ENV=production`. Pentru Ban: `ANTHROPIC_API_KEY` (o scrii tu, doar
   aici) și restul din [ASISTENT.md](ASISTENT.md).
3. Volum: un volum numit montat pe `/data` (contoarele zilnice ale asistentului).
4. Resurse: limită de memorie 768 MB.
5. Domeniu: `undeseducbaniinostri.ro`, portul containerului **3000**, HTTPS cu Let's Encrypt.
   Încă un domeniu `www.undeseducbaniinostri.ro` cu redirecționare spre cel fără `www`.
6. Publicare automată: copiază adresa webhook-ului din Dokploy (Deployments) în GitHub →
   Settings → Secrets → Actions, cu numele `DOKPLOY_DEPLOY_URL`. Workflow-ul „Imaginea
   site-ului” o apelează după fiecare imagine nouă.
7. Verificare: `https://undeseducbaniinostri.ro/api/health` răspunde `ok`.

Opțiunile de build (`VITE_PREVIEW`, `VITE_NEWSLETTER_ACTION`, `VITE_DONATE_URL`) nu mai sunt în
Dokploy, ci în GitHub → Settings → Variables → Actions, pentru că imaginea se construiește acolo.
Nu sunt secrete: ajung în JavaScript-ul public.

## Runner-ul `ro`

Pentru sursele care răspund doar din România: [SERVER_RO.md](SERVER_RO.md). Runner-ul rulează
sub un utilizator propriu, **fără** acces la Docker, și pornește doar workflow-uri programate
sau manuale, niciodată codul unei cereri de modificare.

## Domeniul și Cloudflare

- `undeseducbaniinostri.ro`: înregistrare A (și AAAA) către server.
- Vechiul `undesaducbaniinostri.ro` rămâne o redirecționare 301 către domeniul nou.
- Cu proxy-ul Cloudflare activ: SSL „Full (strict)”, „Always Use HTTPS”, iar pentru Ban
  `ASSISTANT_IP_HEADER=cf-connecting-ip` (doar dacă serverul primește trafic numai prin
  Cloudflare).

## Copii de siguranță

Site-ul nu ține date care nu se pot reface: codul și instantaneele de date sunt în Git, imaginea
în registry. Pe server se pierd doar setările Dokploy și contoarele asistentului; exportă
setările Dokploy după fiecare schimbare.
