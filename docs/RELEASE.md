# Versiuni

| Etapă       | Etichetă        | Ce înseamnă                                                        |
| ----------- | --------------- | ------------------------------------------------------------------ |
| Beta        | `v0.9.0-beta.N` | totul funcționează, cifrele apar doar în previzualizare            |
| Pre-lansare | `v1.0.0-pre`    | codul e public, sursele verificate apar pe site; versiunea actuală |
| Candidat    | `v1.0.0-rc.N`   | criteriile de mai jos îndeplinite; doar corecturi                  |
| Stabilă     | `v1.0.0`        | lansarea publică, 1 ianuarie 2027                                  |

Producția se construiește fără `VITE_PREVIEW`: sursele neverificate nu apar. Cu `VITE_PREVIEW=1`
(și `MCP_PREVIEW=1` pentru Ban și MCP) apar și ele, cu banda „Previzualizare”; așa rulează
testele din browser.

## Criterii pentru `v1.0.0`

| Criteriu                                       | Stare la 18.12.2026                                                            | Ce mai trebuie                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| Sursele principale verificate                  | 17 din 27 surse `activ`, toate prin verificarea automată                       | —                                                                                               |
| `/confidentialitate` și `/termeni` revizuite   | redactate, nerevizuite                                                         | revizia unui jurist; variabilele de identitate (`VITE_TITULAR_*`, `VITE_RESPONSABIL_EDITORIAL`) |
| Domeniu, server, DNS                           | la 21.12.2026: prin Cloudflare (SSL strict, HTTPS forțat, `www` redirecționat) | secretul `DOKPLOY_DEPLOY_URL`                                                                   |
| Ban                                            | fără cheie la 17.12.2026                                                       | `ANTHROPIC_API_KEY` și plafonul de cheltuială                                                   |
| `pnpm verify` și testele din browser pe `main` | verzi                                                                          | —                                                                                               |

## Cum se face o versiune

1. Se actualizează [CHANGELOG.md](CHANGELOG.md) și `version` din `package.json`, într-un PR unit cu CI verde.
2. Se creează eticheta și release-ul pe GitHub, marcat „pre-release” pentru beta și rc.
