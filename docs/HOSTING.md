# Unde găzduim site-ul

Site-ul este o aplicație Node (TanStack Start + Nitro) împachetată ca imagine Docker
(`Dockerfile`), testată în CI la fiecare PR. Poate rula oriunde rulează Docker.

## Recomandare: site-ul pe serverul existent (Dokploy), datele separat

Site-ul nu are nevoie de un server în România: poate rula pe orice VPS din UE.
România contează doar pentru _descărcarea_ surselor care refuză cererile din GitHub
Actions (legislatie.just.ro, cdep.ro, data.gov.ro, ccr.ro). Nu știm încă dacă refuză
IP-urile din afara României sau doar pe cele ale centrelor de date americane, așa că:

1. Pe serverul existent rulează `bash infra/prova-acces.sh` (o cerere GET pe sursă,
   fără root, fără instalări). Trimite rezultatul.
2. Dacă sursele răspund de acolo, runner-ul de date poate sta pe același server (eticheta
   `ro` se schimbă în workflow-uri) și nu e nevoie de nimic în plus.
3. Dacă răspund doar din România, un VPS rumeno minim (1 vCPU, 1 GB) face doar
   descărcările, cu `infra/runner-ro/setup.sh`; site-ul rămâne unde este.

### Site-ul cu Dokploy

Dokploy are deja proxy (Traefik) și HTTPS, deci `infra/site/compose.yaml` (cu Caddy)
nu e necesar acolo. Pași în interfața Dokploy:

1. Conectează GitHub (repository-ul e privat): din setările Dokploy, sursa Git GitHub,
   apoi instalează aplicația GitHub doar pe repository-ul `undeseducbaniinostri`.
2. Creează o aplicație nouă: sursa GitHub, ramura `main`, tipul de build **Dockerfile**,
   calea `Dockerfile` (rădăcina repository-ului).
3. Variabile de mediu: `NODE_ENV=production`. „Build Args” (opționale): `VITE_PREVIEW=1`
   pentru o instalare de test care arată și datele încă neverificate (cu banda
   „Previzualizare”); pentru publicul larg se lasă gol, iar cifrele apar după verificarea
   surselor (`docs/VERIFICARE.md`). `VITE_NEWSLETTER_ACTION` și `VITE_DONATE_URL`: vezi
   `docs/SUSTINERE.md`.
4. Domeniu: portul containerului **3000**, HTTPS cu Let's Encrypt.
5. Pornește publicarea automată la push pe `main`. Datele sunt incluse în imagine, deci
   fiecare instantaneu nou (PR-urile `date-site/*`) ajunge pe site la următorul build.
6. Verificare: `https://domeniu/api/health` răspunde `ok`.

Imaginea rulează ca utilizator neprivilegiat; dacă Dokploy permite, setează și sistem de
fișiere doar-citire și limită de memorie (512 MB ajung).

## Varianta „totul pe un server din România”

Un singur VPS în România (vezi [SERVER_RO.md](SERVER_RO.md)) poate face ambele lucruri:
descărcările de date (runner GitHub) și site-ul (Docker + Caddy, HTTPS automat).

- **Publicare**: workflow-ul „Publicare site (server România)”, pornit manual,
  construiește imaginea pe server și repornește site-ul. Nu există chei SSH în GitHub.

Compromis de siguranță: ca runner-ul să poată porni containere, utilizatorul lui trebuie
pus în grupul `docker`, ceea ce îi dă practic drepturi de administrator pe server.
Repository-ul fiind privat, riscul e mic; dacă devine public, separăm site-ul pe alt
server sau folosim un registry de imagini.

### Pași (după instalarea runner-ului)

```bash
# pe server, ca root
curl -fsSL https://get.docker.com | sh
usermod -aG docker runner && systemctl restart 'actions.runner.*'
ufw allow 80/tcp && ufw allow 443/tcp
```

Apoi: înregistrarea DNS A/AAAA a domeniului către server, variabila de repository
`SITE_DOMAIN` (Settings → Secrets and variables → Actions → Variables) și mediul
`productie` (Settings → Environments; poți cere aprobare la fiecare publicare).
Pornește workflow-ul „Publicare site (server România)”.

## Alternative

| Variantă                            | Pentru                                 | Contra                                                        |
| ----------------------------------- | -------------------------------------- | ------------------------------------------------------------- |
| VPS existent + Dokploy (recomandat) | fără cost nou, HTTPS și deploy automat | sursele blocate pot cere un runner separat în România         |
| VPS România                         | un singur server, simplu, ieftin       | tu administrezi serverul                                      |
| Cloudflare / Vercel / Netlify       | fără server de administrat, CDN global | alt furnizor, limite de dimensiune pentru date, eventual cost |

TanStack Start se poate publica pe oricare fără rescriere (Nitro schimbă doar ținta).

## Domeniul

Un domeniu `.ro` se cumpără de la orice registrar acreditat ROTLD. Verifică întâi dacă
numele dorit e liber (de exemplu `undeseducbaniinostri.ro`).

## Asistentul (opțional)

Pentru pagina `/asistent` vezi `docs/ASISTENT.md`: se activează doar dacă setezi `ANTHROPIC_API_KEY` în Dokploy.
