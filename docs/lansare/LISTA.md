# Lista de lansare (1 ianuarie 2027)

Fiecare punct se bifează cu o dovedă: adresă, ieșirea unei comenzi sau o captură. Un punct fără
dovadă rămâne nebifat.

## Înainte de lansare

### Identitate și juridic

- [ ] Variabilele GitHub (Settings → Variables): `VITE_TITULAR_NUME`, `VITE_TITULAR_FORMA`,
      `VITE_TITULAR_ADRESA`, `VITE_CONTACT_EMAIL`, `VITE_RESPONSABIL_EDITORIAL`.
      `VITE_CONTACT_EMAIL` este `contact@undeseducbaniinostri.ro`.
- [ ] `VITE_PREVIEW` nu este setat în variabile, nici ca build arg în Dokploy.
- [ ] `pnpm lansare` trece fără blocaje.
- [ ] Revizia unui jurist pentru `/confidentialitate`, `/termeni`, politicile condiționale ale
      surselor și punctele din `docs/legal/LEGAL-AUDIT.md`.
- [ ] Cererile pregătite din `docs/cereri/` sunt trimise sau retrase, după decizia mentenantului.

### Publicare și server

- [ ] Secretul `DOKPLOY_DEPLOY_URL` este adăugat în GitHub (Settings → Secrets).
- [ ] Imaginea `main` este construită cu variabilele de mai sus; pagina `/despre` arată titularul
      și contactul, nu „document în pregătire”.
- [ ] `https://undeseducbaniinostri.ro/api/health` răspunde `{"ok":true}`.
- [ ] `http://` și `www.` duc la `https://undeseducbaniinostri.ro`, cu calea păstrată.
- [ ] Certificatul este valid și Cloudflare rămâne pe SSL Full (strict).
- [ ] Fluxurile `sanatate-site` și `paznic-date` sunt verzi.

### Date și conținut

- [ ] Fiecare sursă `activ` are `verifiedAt`; nicio sursă neverificată nu apare pe site.
- [ ] Paginile principale (acasă, bani publici, legi și politică, achiziții, localități,
      `/surse`) se deschid fără bandă „Previzualizare”.
- [ ] Aspectul verificat la 390, 768 și 1280 px.
- [ ] Textele din [ANUNT.md](ANUNT.md) și [POSTARI.md](POSTARI.md) corespund cu ce arată site-ul.

### Contact și asistență

- [ ] Un mesaj de test către `contact@undeseducbaniinostri.ro` ajunge în căsuța de destinație.
- [ ] Ban se anunță doar dacă are cheie și plafon de cheltuială configurate; altfel nu se
      menționează.
- [ ] Conexiunea la `/api/mcp` a fost încercată cu un client real înainte de a o anunța.

### Căutare

- [ ] Proprietatea este adăugată în Search Console și `sitemap.xml` este trimis.
- [ ] `robots.txt` permite indexarea paginilor publice.

## În ziua lansării

- [ ] Se actualizează `version` din `package.json` și [CHANGELOG.md](../CHANGELOG.md) într-un PR cu
      CI verde.
- [ ] Se creează eticheta `v1.0.0` și release-ul pe GitHub (nu „pre-release”).
- [ ] Se publică comunicatul și textele pentru rețele.
- [ ] Se urmărește primul ceas: `/api/health`, jurnalul serverului, căsuța de contact.

## După lansare

- [ ] Primele semnalări se tratează conform procedurii de pe `/corecturi`.
- [ ] Se activează 2FA pe contul GitHub (obligatorie din 1 februarie 2027).
- [ ] Se revizuiesc politicile de sursă cu data de revizuire depășită.
