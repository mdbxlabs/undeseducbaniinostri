#!/usr/bin/env node
// Prerevizie automată a instantaneelor de date: reguli deterministe, fără modele.
// Folosire: node tools/revizie/revizie-date.mjs [--base main] [--sector indicatori|recente|fonduri|datorie]
// Iese cu cod 1 doar la ERORI (date imposibile). Avertismentele sunt pentru ochii omului.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const args = process.argv.slice(2)
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null)
const base = opt('--base')
const only = opt('--sector')
// REVIZIE_DIR permite rularea pe o copie a datelor (de exemplu versiunea de pe main).
const DIR = process.env.REVIZIE_DIR ?? 'apps/web/src/data'

const errors = []
const warnings = []
const notes = []
const err = (s, m) => errors.push(`[${s}] ${m}`)
const warn = (s, m) => warnings.push(`[${s}] ${m}`)

const load = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8'))
function loadBase(f) {
  if (!base) return null
  try {
    return JSON.parse(
      execFileSync('git', ['show', `${base}:${DIR}/${f}`], { maxBuffer: 1 << 28 }).toString(),
    )
  } catch {
    return null
  }
}
const num = (c) => (c && c[0] !== null && c[0] !== undefined ? Number(c[0]) : null)
const monthsBetween = (a, b) => {
  const t = (p) => {
    const q = /^(\d{4})-Q(\d)$/.exec(p)
    if (q) return Number(q[1]) * 12 + Number(q[2]) * 3
    const m = /^(\d{4})-(\d{2})$/.exec(p)
    if (m) return Number(m[1]) * 12 + Number(m[2])
    return Number(p) * 12 + 12
  }
  return t(b) - t(a)
}

/** Serii pe țară: {geo: {perioadă: [valoare, marcaj]}}. */
function checkSeriesMap(sector, id, series, unit, fetchedAt, prevSeries) {
  const ro = series.RO ?? {}
  const periods = Object.keys(ro)
    .filter((p) => num(ro[p]) !== null)
    .sort()
  if (periods.length === 0) return err(sector, `${id}: România nu are nicio valoare`)
  const last = periods[periods.length - 1]
  const lag = monthsBetween(last, fetchedAt.slice(0, 7))
  const limit = /^\d{4}$/.test(last) ? 24 : 6 // anuale: ~2 ani; lunare/trimestriale: 6 luni
  if (lag > limit)
    warn(sector, `${id}: ultima valoare (${last}) e cu ${lag} luni în urma descărcării`)
  const vals = periods.map((p) => num(ro[p]))
  for (const [i, v] of vals.entries()) {
    if (unit.includes('%') && Math.abs(v) > 100 && !id.includes('inflatie'))
      err(sector, `${id}: ${periods[i]} are ${v} ${unit}, imposibil pentru un procent`)
  }
  const diffs = vals.slice(1).map((v, i) => Math.abs(v - vals[i]))
  const med = [...diffs].sort((a, b) => a - b)[Math.floor(diffs.length / 2)] ?? 0
  const lastDiff = diffs[diffs.length - 1] ?? 0
  if (diffs.length >= 6 && lastDiff > Math.max(4 * med, 1))
    warn(
      sector,
      `${id}: salt ${vals.at(-2)} → ${vals.at(-1)} (${last}), de ${(lastDiff / (med || 1)).toFixed(1)} ori peste variația obișnuită`,
    )
  if (prevSeries) {
    const prev = prevSeries.RO ?? {}
    for (const p of Object.keys(prev)) {
      const a = num(prev[p])
      const b = num(ro[p])
      if (a !== null && b === null) warn(sector, `${id}: ${p} avea valoare și acum lipsește`)
      else if (a !== null && b !== null && a !== b)
        notes.push(`[${sector}] ${id} ${p}: ${a} → ${b} (revizuire)`)
    }
    const newer = periods.filter((p) => !(p in prev))
    if (newer.length) notes.push(`[${sector}] ${id}: perioade noi ${newer.join(', ')}`)
  }
}

function indicatori() {
  const d = load('indicatori.json')
  const b = loadBase('indicatori.json')
  for (const i of d.indicators) {
    const prev = b?.indicators?.find((x) => x.id === i.id)
    checkSeriesMap('indicatori', i.id, i.series, i.unit, i.fetchedAt, prev?.series)
  }
}
function recente() {
  const d = load('recente.json')
  const b = loadBase('recente.json')
  for (const s of d.series) {
    const prev = b?.series?.find((x) => x.id === s.id)
    checkSeriesMap('recente', s.id, s.series, s.unit, s.fetchedAt, prev?.series)
    if (s.updated && monthsBetween(s.updated.slice(0, 7), s.fetchedAt.slice(0, 7)) > 3)
      warn(
        'recente',
        `${s.id}: Eurostat a actualizat seria la ${s.updated.slice(0, 10)}, mult înainte de descărcare`,
      )
  }
}
function fonduri() {
  const d = load('fonduri.json')
  if (d.rows.length === 0) return warn('fonduri', 'instantaneul e gol (încă nedescărcat)')
  const ro = d.rows.filter((r) => r.ms === 'RO')
  for (const f of ['ERDF', 'CF', 'ESF', 'YEI', 'EAFRD', 'EMFF'])
    if (!ro.some((r) => r.fund === f)) warn('fonduri', `România nu are rând pentru ${f}`)
  const keys = ['eu_amount', 'total_amount', 'total_eligible_expenditure']
  for (const r of d.rows) {
    for (const k of keys)
      if (r[k] !== null && Number(r[k]) < 0)
        err('fonduri', `${r.ms}/${r.fund}: ${k} negativ (${r[k]})`)
    if (
      r.eu_amount !== null &&
      r.total_amount !== null &&
      Number(r.eu_amount) > Number(r.total_amount)
    )
      err(
        'fonduri',
        `${r.ms}/${r.fund}: suma UE (${r.eu_amount}) depășește planul total (${r.total_amount})`,
      )
    if (
      r.total_eligible_expenditure !== null &&
      r.total_amount !== null &&
      Number(r.total_amount) > 0 &&
      Number(r.total_eligible_expenditure) > 3 * Number(r.total_amount)
    )
      warn('fonduri', `${r.ms}/${r.fund}: cheltuiala declarată e de peste 3 ori planul`)
  }
}
function datorie() {
  const d = load('datorie.json')
  const gd = d.series?.RO?.GD?.PC_GDP ?? {}
  checkSeriesMap(
    'datorie',
    'datorie % PIB',
    { RO: gd },
    '% din PIB',
    d.fetchedAt,
    loadBase('datorie.json')?.series?.RO?.GD?.PC_GDP && {
      RO: loadBase('datorie.json').series.RO.GD.PC_GDP,
    },
  )
}

const sectors = { indicatori, recente, fonduri, datorie }
for (const [name, fn] of Object.entries(sectors)) {
  if (only && only !== name) continue
  try {
    fn()
  } catch (e) {
    err(name, `nu am putut citi sau interpreta instantaneul: ${e.message}`)
  }
}

if (args.includes('--json')) {
  console.log(JSON.stringify({ errors, warnings, notes }))
  process.exit(errors.length ? 1 : 0)
}
const block = (title, xs) =>
  xs.length ? `## ${title} (${xs.length})\n${xs.map((x) => `- ${x}`).join('\n')}\n` : ''
console.log(
  `# Prerevizie date\n\n${base ? `Comparat cu \`${base}\`.\n` : 'Fără comparație cu o versiune anterioară.\n'}`,
)
console.log(
  block('Erori', errors) +
    block('Avertismente', warnings) +
    block('Schimbări față de versiunea anterioară', notes),
)
if (!errors.length && !warnings.length) console.log('Nicio anomalie găsită de regulile automate.\n')
console.log('_Regulile automate nu înlocuiesc verificarea unui om: nu compară cu sursa oficială._')
process.exit(errors.length ? 1 : 0)
