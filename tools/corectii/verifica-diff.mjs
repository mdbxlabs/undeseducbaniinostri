// Poarta de siguranță dintre agentul Claude și GitHub.
// Primește lista fișierelor schimbate și corecția (patch), și refuză tot ce ține de decizii umane:
// verificarea surselor, /aproba, workflow-uri, infrastructură, instrucțiunile agenților.
// Folosire: node tools/corectii/verifica-diff.mjs <baza>   (compară HEAD cu <baza>)
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const DOSARE_INTERZISE = [
  '.github/',
  'infra/',
  '.claude/',
  'docs/verificari/',
  'AGENTS.md',
  'CLAUDE.md',
]
const MAX_FISIERE = 12
const MAX_LINII = 600

// Linii adăugate sau șterse care ating verificarea sau aprobarea.
const LINII_INTERZISE = [
  { re: /verifiedAt|verifiedBy/, motiv: 'atinge verifiedAt/verifiedBy' },
  { re: /\/aproba/, motiv: 'conține /aproba' },
  { re: /"status"\s*:\s*"activ"/, motiv: 'trece o sursă în activ' },
]

/** @returns {string[]} motivele refuzului (gol = corecția e acceptabilă) */
export function verifica(fisiere, patch) {
  const motive = []
  if (fisiere.length === 0) motive.push('nicio schimbare')
  if (fisiere.length > MAX_FISIERE) motive.push(`prea multe fișiere (${fisiere.length})`)
  for (const f of fisiere) {
    if (DOSARE_INTERZISE.some((d) => f === d || f.startsWith(d))) {
      motive.push(`fișier interzis: ${f}`)
    }
    if (f.startsWith('/') || f.includes('..')) motive.push(`cale suspectă: ${f}`)
  }
  const linii = patch.split('\n').filter((l) => /^[+-](?![+-])/.test(l))
  if (linii.length > MAX_LINII) motive.push(`prea multe linii schimbate (${linii.length})`)
  for (const l of linii) {
    for (const { re, motiv } of LINII_INTERZISE) {
      if (re.test(l)) motive.push(`${motiv}: ${l.slice(0, 80)}`)
    }
  }
  return motive
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const baza = process.argv[2] ?? 'origin/main'
  const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 << 20 })
  const fisiere = git('diff', '--name-only', `${baza}...HEAD`).split('\n').filter(Boolean)
  const patch = git('diff', `${baza}...HEAD`)
  const motive = verifica(fisiere, patch)
  if (motive.length > 0) {
    for (const m of motive) console.error(`::error::${m}`)
    process.exit(1)
  }
  console.log(`Corecție acceptabilă: ${fisiere.length} fișiere.`)
}
