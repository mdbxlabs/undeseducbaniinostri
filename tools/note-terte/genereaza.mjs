// Generează docs/THIRD_PARTY_NOTICES.md din registrul surselor. Rulează: node tools/note-terte/genereaza.mjs
// Cu --check nu scrie nimic: iese cu cod 1 dacă fișierul nu e la zi.
import { readFileSync, writeFileSync } from 'node:fs'

const root = new URL('../../', import.meta.url)
const { sources } = JSON.parse(
  readFileSync(new URL('packages/registry/sources.json', root), 'utf8'),
)

const cell = (s) => String(s).replaceAll('|', '\\|').replaceAll('\n', ' ')
const rows = sources
  .map((s) => `| \`${s.id}\` | ${cell(s.institution)} | ${cell(s.license)} | ${s.url} |`)
  .join('\n')

const out = `# Note despre datele terțe

Licența din [\`LICENSE\`](../LICENSE) se aplică codului proiectului. Datele afișate pe site vin din surse oficiale
și își păstrează licența și cerințele de atribuire ale titularilor. Tabelul se generează din
[registrul surselor](../packages/registry/sources.json) cu \`node tools/note-terte/genereaza.mjs\`;
nu-l edita de mână.

„de verificat” înseamnă că licența nu a fost încă confirmată de un om pe pagina oficială. Până atunci
nu o prezentăm ca fiind una anume.

| Sursă | Titular | Licență (așa cum e notată) | Adresă oficială |
| ----- | ------- | -------------------------- | --------------- |
${rows}

## Atribuiri cerute

- Limitele administrative (hărți): © EuroGeographics, Eurostat (GISCO). Reutilizare cu atribuire.
- Date Eurostat: reutilizare autorizată cu menționarea sursei, © Uniunea Europeană.
- Fonduri de coeziune: Comisia Europeană, CC0 1.0.
- Rezultatele alegerilor: Autoritatea Electorală Permanentă, prin Code for Romania.
- Trasee de autostrăzi: © contribuitorii OpenStreetMap, licența ODbL 1.0. Baza de date derivată (\`apps/web/src/data/autostrazi.json\`) se redistribuie sub ODbL 1.0 (share-alike) și rămâne separată de datele oficiale.

## Dependențe

Pachetele npm și Python folosite sunt în \`pnpm-lock.yaml\` și \`etl/uv.lock\`, fiecare cu licența lui.
`

const target = new URL('docs/THIRD_PARTY_NOTICES.md', root)
if (process.argv.includes('--check')) {
  let current = ''
  try {
    current = readFileSync(target, 'utf8')
  } catch {}
  // Un formatator poate realinia coloanele tabelului: comparăm fără spațiile de aliniere.
  const norm = (t) =>
    t
      .replace(/[ -]+/g, ' ')
      .replace(/ ?\| ?/g, '|')
      .trim()
  if (norm(current) !== norm(out)) {
    console.error(
      'docs/THIRD_PARTY_NOTICES.md nu e la zi: rulează node tools/note-terte/genereaza.mjs',
    )
    process.exit(1)
  }
} else {
  writeFileSync(target, out)
}
