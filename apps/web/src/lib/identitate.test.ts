import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const radacina = new URL('../../../../', import.meta.url).pathname
const citeste = (cale: string) => readFileSync(radacina + cale, 'utf-8')

// Variabilele de identitate se citesc la construire. Dacă lipsesc din Dockerfile sau din
// workflow-ul imaginii, valorile definite de mentenant nu ajung niciodată pe site.
const variabile = [
  ...new Set(citeste('apps/web/src/lib/identitate.ts').match(/VITE_[A-Z_]+/g) ?? []),
]

describe('identitatea titularului în imagine', () => {
  it('citește cinci variabile', () => {
    expect(variabile).toHaveLength(5)
  })

  it.each(variabile)('%s este argument de build în Dockerfile', (nume) => {
    expect(citeste('Dockerfile')).toMatch(new RegExp(`^ARG ${nume}=""`, 'm'))
    expect(citeste('Dockerfile')).toContain(`${nume}=$${nume}`)
  })

  it.each(variabile)('%s este transmis din variabilele GitHub la construirea imaginii', (nume) => {
    expect(citeste('.github/workflows/imagine.yml')).toContain(`${nume}=\${{ vars.${nume} }}`)
  })
})
