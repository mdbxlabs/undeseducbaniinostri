# Server MCP (doar citire)

Endpoint: `/api/mcp` (Model Context Protocol, Streamable HTTP, fără sesiuni).

```json
{
  "mcpServers": {
    "undeseducbaniinostri": { "type": "http", "url": "https://<domeniu>/api/mcp" }
  }
}
```

Instrumente:

- `list_datasets`: seturile de date, coloanele, sursa și dacă sursa a fost verificată.
- `query_dataset`: rânduri filtrate prin egalitate pe coloane, maximum 200 pe cerere.

Seturi: `surse`, `cofog`, `executie_bgc`, `bugete_locale`, `institutii`.

Aceleași reguli ca pe site: valorile sunt text zecimal exact, `null` înseamnă lipsă,
iar datele dintr-o sursă neverificată de un om nu sunt servite în producție.
