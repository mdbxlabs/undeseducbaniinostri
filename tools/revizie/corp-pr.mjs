#!/usr/bin/env node
// Corpul PR-ului pentru un instantaneu cu risc: motivele, dovezile de verificat și cum se aprobă.
import { readFileSync } from 'node:fs'

const [clsFile, file, runUrl] = process.argv.slice(2)
const c = JSON.parse(readFileSync(clsFile, 'utf8'))
const list = (xs) => (xs.length ? xs.map((x) => `- ${x}`).join('\n') : '- nimic')
const d = c.dovezi ?? {}
const links = [
  d.url ? `- [ ] Sursa oficială răspunde și arată aceleași valori: ${d.url}` : null,
  d.sha256 ? `- [ ] Amprenta fișierului descărcat: \`${d.sha256}\`` : null,
  d.fetchedAt ? `- [ ] Data descărcării e plauzibilă: ${d.fetchedAt}` : null,
  `- [ ] Diferențele din fila „Files changed” se explică prin motivele de mai sus`,
  `- [ ] Rularea și jurnalul complet: ${runUrl}`,
].filter(Boolean)

console.log(`Instantaneu nou pentru \`${file}\`, clasificat **risc**: porțile automate au trecut, dar ceva e neobișnuit și cere ochii unui om.

## De ce nu s-a publicat automat
${list(c.risc)}

## Ce verifici
${links.join('\n')}

## Alte schimbări observate
${list(c.info.slice(0, 30))}

## Cum decizi
- Comentează \`/aproba\` ca să publici (doar mentenanții).
- Comentează \`/respinge <motiv>\` ca să închizi fără publicare.

Aprobarea publică doar acest instantaneu. Nu marchează sursa ca verificată (\`verifiedAt\` rămâne separat).

🤖 Generat automat de pipeline-ul de date.`)
