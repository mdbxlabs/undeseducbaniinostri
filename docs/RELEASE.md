# Versiuni

| Etapă              | Etichetă        | Ce înseamnă                                                                                       |
| ------------------ | --------------- | ------------------------------------------------------------------------------------------------- |
| Pre-stabilă (beta) | `v0.9.0-beta.N` | funcționează complet, dar cifrele sunt „Previzualizare”; se poate arăta unor oameni de încredere  |
| Pre-lansare        | `v1.0.0-pre`    | codul e public; cifrele rămân „Previzualizare” până la verificarea surselor; lansare la 1.01.2027 |
| Candidat (rc)      | `v1.0.0-rc.N`   | sursele principale verificate de un om, textele juridice revizuite; doar corecturi                |
| Stabilă            | `v1.0.0`        | public; sursele neverificate rămân ascunse                                                        |

## Rularea versiunii beta

La build: `VITE_PREVIEW=1` (și, pentru Ban, tool-urile arată date marcate dacă `MCP_PREVIEW=1`).
Cifrele din surse neverificate apar cu avertismentul „Previzualizare”. Fără `VITE_PREVIEW`,
sursele neverificate sunt ascunse (comportamentul versiunii stabile).

## Criterii pentru 1.0.0-rc.1

1. Cel puțin sursele Eurostat, MF (execuție, entități) și bugetele locale verificate de un om
   (`verifiedAt` în `packages/registry/sources.json`, după `docs/VERIFICARE.md`).
2. `/confidentialitate` și `/termeni` revizuite de un jurist; operatorul și contactul completate.
3. Domeniul, serverul și DNS-ul configurate (`docs/HOSTING.md`).
4. Chei și plafon de cheltuială pentru Ban, dacă îl pornim.
5. `pnpm verify` și testele end-to-end verzi pe `main`.

## Cum se face o versiune

1. Actualizezi `CHANGELOG.md` și `version` din `package.json`.
2. PR cu ele, merge cu CI verde.
3. Etichetă și release (marcat „pre-release” pentru beta/rc).
