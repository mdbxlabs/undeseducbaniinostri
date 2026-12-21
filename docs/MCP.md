# Server MCP (doar citire)

Endpoint: `https://undeseducbaniinostri.ro/api/mcp` (Model Context Protocol, Streamable HTTP,
fără sesiuni). Codul: `apps/web/src/lib/mcp/`.

```json
{
  "mcpServers": {
    "undeseducbaniinostri": {
      "type": "http",
      "url": "https://undeseducbaniinostri.ro/api/mcp"
    }
  }
}
```

Pagina publică de conectare, în română: `/mcp`. Modelul rulează în aplicația utilizatorului, pe contul lui; site-ul nu primește cheia sau abonamentul. Disponibilitatea în fiecare aplicație depinde de plan și de țară și se verifică la furnizorul aplicației.

## Instrumente

- `list_datasets`: seturile de date, coloanele, sursa și dacă sursa a fost verificată.
- `query_dataset`: rânduri filtrate prin egalitate pe coloane, 50 implicit și cel mult 200 pe
  cerere, cu `offset` pentru paginare.

## Seturi

`surse`, `cofog`, `executie_bgc`, `bugete_locale`, `institutii`, `achizitii_ted`, `legi_senat`,
`indicatori_sociali`. Aceleași seturi se descarcă ca JSON de la `/api/date/<set>`.

## Reguli

Aceleași ca pe site: valorile sunt text zecimal exact, `null` înseamnă lipsă, iar datele dintr-o
sursă neverificată nu se servesc în producție (`MCP_PREVIEW=1` le arată marcate, pentru teste).

## Resurse și prompturi

- Resursa `udbn://metodologie` (Markdown): regulile de metodă, aceleași ca în `list_datasets` și în instrucțiunile serverului (`apps/web/src/lib/mcp/metodologie.ts`).
- Promptul `intrebare_civica` (`intrebare`): întrebarea, precedată de metodologie.

## Limite

`apps/web/src/lib/mcp/garda.ts`, înainte de protocol:

- originea din browser: doar site-ul și cele din `MCP_ALLOWED_ORIGINS` (listă separată prin virgulă); fără antet `Origin` cererea trece; altfel 403;
- mărimea cererii: 64 KiB după `Content-Length`, altfel 413;
- ritm pe rețea (IPv4 sau IPv6 /64, aceeași cheie ca asistentul): `MCP_PER_IP_HOUR` (implicit 600) și `MCP_PER_IP_DAY` (implicit 5000), în memorie, altfel 429 cu `Retry-After`;
- timp: 15 s pe cerere, altfel 504;
- parametri: nume de set și coloane de cel mult 64 de caractere, valori de cel mult 200, cel mult 10 filtre, 200 de rânduri pe pagină.

Conținutul cererilor nu se înregistrează.

## Competențe

`skills/` (Agent Skills): `romania-civic-intelligence`, `romania-public-finance`, `romania-public-procurement`. Cazuri de evaluare: `skills/evals/intrebari.json`; consistența lor se verifică în `apps/web/src/lib/mcp/skills.test.ts`, fără model.
