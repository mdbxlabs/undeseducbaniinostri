---

name: romania-public-finance
description: Read Romanian public finance data (monthly execution of the general consolidated budget, yearly revenues and spending of every city hall and county council, spending by government function compared with the EU, social and economic indicators) from the "Unde se duc banii noștri?" MCP server. Use for questions about how much Romania, a ministry-level budget, a city or a county spends or collects, per capita figures, or comparisons with the EU average.
license: AGPL-3.0-or-later
metadata:
author: mdbxlabs
version: "0.1.0"
---

# Romanian public finance

Use together with `romania-civic-intelligence` (common rules).

## Datasets

| Dataset              | Content                                                                               | Unit                    |
| -------------------- | ------------------------------------------------------------------------------------- | ----------------------- |
| `executie_bgc`       | Ministry of Finance monthly execution, cumulative from 1 January                      | million lei, % of GDP   |
| `bugete_locale`      | revenues and spending per local administrative unit, per year                         | lei                     |
| `institutii`         | public entities: fiscal code, county, main authorising officer                        | —                       |
| `cofog`              | general government spending by function (Eurostat), Romania, EU, other states         | % GDP, % total, million |
| `indicatori_sociali` | Eurostat indicators (poverty, health, education, pensions, GDP per capita, inflation) | %                       |

## How to query

- `executie_bgc` is cumulative: the value at `period_end` 2025-06-30 covers January–June. For one month, subtract the previous month of the same year and say so. Do not compare a partial year with a full year.
- `bugete_locale`: filter by `id` (SIRUTA code, `PMB-…` for Bucharest, `CJ-…` for counties) or by `name` and `county`, plus `year`. First list the `key` values for one unit and year, then pick the indicator. Revenue keys start with `venituri.`, economic spending with `economic.`, functional spending with `functional.`; do not add economic and functional totals together (they are two views of the same spending).
- Bucharest: the city hall (`PMB-…`) and the six sectors are separate budgets.
- Per capita: divide `lei` by `population` of the same row and year, state that you computed it, and skip rows where `population` is null.
- `cofog` and `indicatori_sociali`: use the same `unit` and `year` for every country compared; check `flag` (e.g. `p` = provisional).

## Do not conclude

- That a high value means waste, or a low value means efficiency.
- Anything about money actually paid to a specific supplier from these datasets: they do not contain payments per contract.
