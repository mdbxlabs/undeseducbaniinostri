#!/usr/bin/env node
// Corpul PR-ului pentru un instantaneu cu risc: motivele, dovezile de verificat și cum se aprobă.
import { readFileSync } from 'node:fs'

const [clsFile, file, runUrl] = process.argv.slice(2)
const c = JSON.parse(readFileSync(clsFile, 'utf8'))
const list = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- nimic')
const d = c.dovezi ?? {}
const links = [
  d.url ? `- Sursa oficială: ${d.url}` : null,
  d.sha256 ? `- Amprenta fișierului descărcat: \`${d.sha256}\`` : null,
  d.fetchedAt ? `- Data descărcării: ${d.fetchedAt}` : null,
  `- Rularea și jurnalul complet: ${runUrl}`,
].filter(Boolean)

console.log(`## Ce se schimbă

Instantaneu nou pentru \`${file}\`, clasificat **risc**: porțile automate au trecut, dar
schimbarea iese din tiparul obișnuit al sursei.

Motivele clasificării:
${list(c.risc)}

Alte schimbări observate:
${list(c.info.slice(0, 30))}

## Dovezi

${links.join('\n')}

## Decizie

- \`/aproba\`: publică acest instantaneu (doar mentenanții).
- \`/respinge <motiv>\`: închide fără publicare.

Aprobarea publică doar acest instantaneu și nu modifică \`verifiedAt\`.`)
