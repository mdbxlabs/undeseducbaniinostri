# Corecții automate (probleme de date)

Claude Code rulează pe VPS-ul din România, cu abonamentul lui Marius. Nu există cheie API în
GitHub: autentificarea e în `/home/runner/.claude`, făcută o singură dată de Marius.

## Ce face

Când „Verificarea surselor” (sau o publicare automată) deschide o problemă `de-verificat-om`,
`date-gresite` sau `date-automat`, workflow-ul **Corecții automate** (`corectii-automate.yml`):

1. alege o problemă deschisă de bot (textul unui străin nu ajunge niciodată la agent);
2. pornește Claude pe un ramură `corectie/problema-N`, cu rețeta potrivită din `.claude/skills/`
   (`reteta-verificare-surse`, `reteta-sursa-cazuta`), fără token GitHub și fără rețea;
3. rulează poarta `tools/corectii/verifica-diff.mjs`;
4. dacă poarta trece, împinge ramura și deschide un PR care închide problema; altfel lasă un
   comentariu cu motivul. O problemă are o singură încercare.

Un om unește PR-ul. Asistentul nu scrie `/aproba`, nu setează `verifiedAt`, nu trece nicio sursă în
`activ`, nu atinge `.github/`, `infra/`, `.claude/`.

## Instalare (o dată)

```bash
# ca root, pe server, după setup.sh
bash infra/runner-ro/setup-corectii.sh
sudo -iu runner      # apoi: claude → /login (contul cu abonament) → /exit
```

Fără autentificare, workflow-ul comentează pe problemă și se oprește fără eroare.

## Limite

- Rulează doar pe `main` și doar cu probleme deschise de `github-actions[bot]`.
- Claude poate citi/edita fișiere și rula `git` local, `uv run pytest` și `uv run ruff`; nu poate
  folosi `curl`, `wget`, WebFetch, WebSearch, `gh` sau `git push`.
- Construirea site-ului (`pnpm verify`) rămâne în CI-ul GitHub: serverul găzduiește și site-ul.
- Un PR deschis cu `GITHUB_TOKEN` nu pornește CI singur; workflow-ul pornește `ci.yml` pe ramură.
