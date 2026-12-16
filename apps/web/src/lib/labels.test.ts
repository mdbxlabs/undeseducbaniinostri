import { domains, statuses } from '@udbn/registry'
import { describe, expect, it } from 'vitest'
import { m } from '../paraglide/messages.js'

const ro = JSON.parse(
  await import('node:fs').then((fs) =>
    fs.readFileSync(new URL('../../messages/ro.json', import.meta.url), 'utf8'),
  ),
)

describe('texte', () => {
  it('fiecare domeniu și stare din registru are etichetă', () => {
    for (const d of domains) expect(ro[`d_${d}`], d).toBeTruthy()
    for (const s of statuses) expect(ro[`s_${s.replace('-', '_')}`], s).toBeTruthy()
  })

  it('mesajele compilate sunt în română', () => {
    expect(m.nav_sources({}, { locale: 'ro' })).toBe('Surse')
  })
})
