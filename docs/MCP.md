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
