---

name: romania-public-procurement
description: Read public procurement award notices published in the EU Tenders Electronic Daily (TED) with a Romanian buyer, from the "Unde se duc banii noștri?" MCP server. Use for questions about which companies won public contracts in Romania, what a public authority bought, or the value of awarded contracts.
license: AGPL-3.0-or-later
metadata:
author: mdbxlabs
version: "0.1.0"
---

# Romanian public procurement (TED)

Use together with `romania-civic-intelligence` (common rules).

## Dataset

`achizitii_ted`: award notices from TED with a buyer in Romania, from 2024. One row per notice.

- `buyers`, `winners`: „name (fiscal code)” separated by „; ”.
- `value` + `currency`: value stated in the award notice. `framework_value` + `framework_currency`: ceiling of a framework agreement.
- `date`: publication date of the notice, not the contract signature date.

## Limits (say them)

- TED covers mostly procedures above EU thresholds; smaller contracts awarded in the Romanian system (SEAP/SICAP) are not here.
- The value in a notice is not the amount paid. A framework ceiling is a maximum, not spending. Never add `value` and `framework_value`, and never add amounts in different currencies.
- Filters are exact equality: to find a company, first page through rows of a buyer or a period and match names yourself; say if the search may be incomplete.

## Do not conclude

- That repeated wins, a single bidder or a high value indicate collusion or corruption. Describe the pattern, cite the notices, state the limits.
