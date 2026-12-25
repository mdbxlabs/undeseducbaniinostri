# Versiuni

O versiune se publică din GitHub: **Actions → Versiune nouă → Run workflow**, cu numărul dorit
(`1.0`, `1.1`, `1.2` …). Fluxul `.github/workflows/versiuni.yml`:

1. creează eticheta `vX.Y` pe commit-ul curent din `main`;
2. creează release-ul pe GitHub, cu notele generate din PR-urile unite de la versiunea precedentă;
3. adaugă eticheta `X.Y` pe imaginea Docker construită pentru același commit.

Nu există fișiere de versiune de actualizat: istoricul este pagina Releases.

Lansarea publică (`1.0`) este 1 ianuarie 2027.

Producția se construiește fără `VITE_PREVIEW`: sursele neverificate nu apar. Cu `VITE_PREVIEW=1`
(și `MCP_PREVIEW=1` pentru Ban și MCP) apar și ele, cu banda „Previzualizare”; așa rulează
testele din browser.
