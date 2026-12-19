import { describe, expect, it } from 'vitest'
import { findDeputies, loadDeputy, votesInMandate } from './deputies'

// Voturi SINTETICE pentru numărarea pe perioada mandatului.
const votes = [
  { at: '2025-01-10T10:00' },
  { at: '2025-02-01T09:00' },
  { at: '2025-02-01T12:00' },
  { at: '2025-03-15T10:00' },
]

describe('votesInMandate', () => {
  it('fără date numără toate voturile', () => {
    expect(votesInMandate(votes, null, null)).toBe(4)
  })
  it('include ziua începutului și ziua încheierii', () => {
    expect(votesInMandate(votes, '2025-02-01', null)).toBe(3)
    expect(votesInMandate(votes, null, '2025-02-01')).toBe(3)
    expect(votesInMandate(votes, '2025-02-01', '2025-02-01')).toBe(2)
  })
})

describe('fișa deputatului, pe instantaneele din depozit', () => {
  it('găsește un deputat după nume, fără diacritice', async () => {
    const hits = await findDeputies('adomnicai', 5, true)
    expect(hits.map((h) => h.id)).toContain('1')
  })
  it('totalurile nu depășesc voturile ținute în mandat', async () => {
    const d = await loadDeputy('1')
    expect(d).not.toBeNull()
    if (!d) return
    expect(d.listed).toBeGreaterThan(0)
    expect(d.listed).toBeLessThanOrEqual(d.held)
    expect(d.options.reduce((s, o) => s + o.count, 0)).toBe(d.listed)
    expect(d.officialUrl).toContain('idm=1&')
  })
  it('un identificator necunoscut nu are fișă', async () => {
    expect(await loadDeputy('999999')).toBeNull()
  })
})
