# Versiuni

| Etapă       | Etichetă        | Ce înseamnă                                                        |
| ----------- | --------------- | ------------------------------------------------------------------ |
| Beta        | `v0.9.0-beta.N` | totul funcționează, cifrele apar doar în previzualizare            |
| Pre-lansare | `v1.0.0-pre`    | codul e public, sursele verificate apar pe site; versiunea actuală |
| Candidat    | `v1.0.0-rc.N`   | criteriile de lansare îndeplinite; doar corecturi                  |
| Stabilă     | `v1.0.0`        | lansarea publică, 1 ianuarie 2027                                  |

Producția se construiește fără `VITE_PREVIEW`: sursele neverificate nu apar. Cu `VITE_PREVIEW=1`
(și `MCP_PREVIEW=1` pentru Ban și MCP) apar și ele, cu banda „Previzualizare”; așa rulează
testele din browser.

## Cum se face o versiune

Versiunea se calculează din titlurile PR-urilor unite în `main` (`tip(zonă): descriere`):

| Titlu                                                     | Efect                   |
| --------------------------------------------------------- | ----------------------- |
| `feat(...)`                                               | crește versiunea minoră |
| `fix(...)`, `perf(...)`                                   | crește patch-ul         |
| `feat(...)!` sau `BREAKING CHANGE:` în corpul commit-ului | crește versiunea majoră |
| `docs`, `refactor`, `test`, `chore`, `ci`, `build`        | nu schimbă versiunea    |

1. Workflow-ul „Versiuni” (`.github/workflows/versiuni.yml`) ține deschis un PR
   `chore(versiune): publică X.Y.Z`, actualizat la fiecare unire în `main`. PR-ul schimbă
   `package.json`, `.release-please-manifest.json`, `CITATION.cff`, versiunea serverului MCP și
   adaugă intrarea în [CHANGELOG.md](CHANGELOG.md). CI pornește explicit pe ramura lui.
2. Unirea PR-ului creează eticheta `vX.Y.Z` și release-ul pe GitHub. Nu se creează etichete de mână.

Prima versiune stabilă este fixată la `1.0.0` prin `release-as` în `release-please-config.json`.
PR-ul ei se unește la 1 ianuarie 2027, nu mai devreme. După publicarea `v1.0.0`, `release-as` se
scoate din configurare, altfel PR-urile următoare ar propune din nou `1.0.0`.
