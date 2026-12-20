# Competențe (Agent Skills)

Instrucțiuni pentru asistenții AI care folosesc serverul MCP al proiectului (`https://undeseducbaniinostri.ro/api/mcp`, vezi `/mcp` pe site). Fiecare dosar conține un `SKILL.md` cu antet YAML (`name`, `description`) și text în Markdown.

| Competență                   | Ce acoperă                                                                           | Seturi MCP                                                                   |
| ---------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `romania-civic-intelligence` | punctul de intrare, regulile comune, ce nu este disponibil                           | `list_datasets`, `surse`                                                     |
| `romania-public-finance`     | bugetul general consolidat, bugete locale, cheltuieli pe funcții, indicatori sociali | `executie_bgc`, `bugete_locale`, `institutii`, `cofog`, `indicatori_sociali` |
| `romania-public-procurement` | anunțuri de atribuire TED cu cumpărător din România                                  | `achizitii_ted`                                                              |

Legislația și voturile parlamentare nu au competență: sursele lor nu permit încă redistribuirea prin MCP.

Competențele nu conțin cifre: cifrele vin doar din unelte, la momentul întrebării. Testele din `apps/web/src/lib/mcp/skills.test.ts` verifică antetul și faptul că fiecare set citat există și este servit.

Instalarea în fiecare aplicație depinde de aplicație și de plan; formatul urmează standardul deschis Agent Skills, neverificat aici față de versiunea curentă a specificației.
