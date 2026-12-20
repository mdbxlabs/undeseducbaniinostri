// Poarta de lansare: verifică ce trebuie definit de mentenant înainte de publicarea oficială.
// Nu face parte din `pnpm verify` și nu rulează în construirea imaginii Docker.
import { readFileSync } from 'node:fs'

const env = process.env
const cerinte = [
  ['VITE_TITULAR_NUME', 'numele titularului site-ului'],
  ['VITE_TITULAR_FORMA', 'forma juridică a titularului'],
  ['VITE_TITULAR_ADRESA', 'adresa titularului'],
  ['VITE_CONTACT_EMAIL', 'adresa de contact pentru corecturi și date personale'],
  ['VITE_RESPONSABIL_EDITORIAL', 'responsabilul editorial'],
]
const probleme = []
for (const [k, d] of cerinte) if (!env[k]?.trim()) probleme.push(`lipsește ${k}: ${d}`)
if (env.VITE_PREVIEW) probleme.push('VITE_PREVIEW este setat: se văd și sursele neverificate')

const politici = JSON.parse(
  readFileSync(new URL('../../packages/registry/politici.json', import.meta.url), 'utf-8'),
)
const scadente = politici.resources.filter(
  (r) => r.reviewDueAt && r.reviewDueAt < new Date().toISOString().slice(0, 10),
)
if (scadente.length) probleme.push(`${scadente.length} politici cu revizuirea depășită`)

const stiri = JSON.parse(
  readFileSync(new URL('../../apps/web/src/data/stiri.json', import.meta.url), 'utf-8'),
)
const aprobate = Object.values(stiri.feeds ?? {}).filter((f) => f.status === 'ok').length
console.log(`publicații de presă aprobate: ${aprobate}`)

if (probleme.length) {
  console.error('Lansarea este blocată:')
  for (const p of probleme) console.error(`- ${p}`)
  process.exit(1)
}
console.log('Poarta de lansare: fără blocaje.')
