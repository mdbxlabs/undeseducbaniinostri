#!/usr/bin/env node
// Paznicul datelor: pentru fiecare ETL programat (etl-*.yml), când a reușit ultima dată pe main.
// Dacă vreunul nu a reușit de mai mult de trei intervale (minimum 7 zile), ține deschisă o
// singură problemă „date-intarziate”; când toate și-au revenit, o închide.
import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'

const DAY = 86_400_000
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' })
const title = 'Date întârziate: un ETL programat nu a mai reușit'

/** Intervalul aproximativ al unui cron „m h zl l zs”, în zile. */
export function intervalDays(cron) {
  const [, h = '*', dom = '*', mon = '*', dow = '*'] = cron.trim().split(/\s+/)
  if (mon !== '*') return 365 / mon.split(',').length
  if (dom !== '*') return 30 / dom.split(',').length
  if (dow !== '*') return 7 / dow.split(',').length
  return 1 / (h === '*' ? 24 : h.split(',').length)
}

// Rulează doar când e pornit direct (nu când e importat de teste).
if (import.meta.url === `file://${process.argv[1]}`) main()

function main() {
  const rows = []
  for (const f of readdirSync('.github/workflows').filter((x) => /^etl-.*\.yml$/.test(x))) {
    const text = readFileSync(`.github/workflows/${f}`, 'utf8')
    const cron = text.match(/cron:\s*"([^"]+)"/)?.[1]
    if (!cron) continue
    const limit = Math.max(7, 3 * intervalDays(cron))
    const runs = JSON.parse(
      gh(
        'api',
        `repos/{owner}/{repo}/actions/workflows/${f}/runs?branch=main&status=success&per_page=1`,
      ),
    )
    const last = runs.workflow_runs?.[0]?.created_at ?? null
    const age = last ? (Date.now() - Date.parse(last)) / DAY : Number.POSITIVE_INFINITY
    rows.push({ f, cron, last, age, late: age > limit, limit })
  }

  const late = rows.filter((r) => r.late)
  const table = [
    '| ETL | Program | Ultima reușită | Zile | Limită |',
    '| --- | --- | --- | --- | --- |',
    ...rows.map(
      (r) =>
        `| ${r.late ? '**' : ''}${r.f}${r.late ? '**' : ''} | \`${r.cron}\` | ${r.last ?? 'niciodată'} | ${Number.isFinite(r.age) ? r.age.toFixed(1) : '∞'} | ${r.limit} |`,
    ),
  ].join('\n')
  console.log(table)

  const open = JSON.parse(
    gh('issue', 'list', '--state', 'open', '--label', 'date-intarziate', '--json', 'number'),
  )
  if (late.length) {
    const body = `${late.length} ETL-uri nu au mai reușit pe main de peste limită. Verifică rulările și sursele.\n\n${table}`
    if (open[0]) gh('issue', 'edit', String(open[0].number), '--body', body)
    else {
      try {
        gh(
          'label',
          'create',
          'date-intarziate',
          '--color',
          '9a6700',
          '--description',
          'ETL programat întârziat',
        )
      } catch {}
      gh('issue', 'create', '--title', title, '--label', 'date-intarziate', '--body', body)
    }
  } else if (open[0]) {
    gh(
      'issue',
      'close',
      String(open[0].number),
      '--comment',
      'Toate ETL-urile au reușit în limită.',
    )
  }
}
