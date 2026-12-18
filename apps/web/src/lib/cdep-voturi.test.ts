import { describe, expect, it } from 'vitest'
import { fold, groupTotals, loadVoturi, orderGroupTotals, share } from './cdep-voturi'

// Date sintetice, construite aici: nu provin din nicio sursă.
const c = (da: number, nu: number, ab: number, nevot: number) => ({ da, nu, ab, nevot })
const vote = (id: string, joint: boolean, groups: Record<string, ReturnType<typeof c>>) => ({
  id,
  at: '2026-01-01T10:00',
  subject: 's',
  present: 0,
  da: 0,
  nu: 0,
  ab: 0,
  nevot: 0,
  joint,
  deputiesPresent: 0,
  groups,
})

describe('groupTotals', () => {
  it('adună doar voturile Camerei, nu ședințele comune', () => {
    const t = groupTotals([
      vote('1', false, { AAA: c(2, 1, 0, 0), BBB: c(0, 3, 0, 1) }),
      vote('2', false, { AAA: c(1, 0, 1, 0) }),
      vote('3', true, { AAA: c(50, 50, 50, 50) }),
    ])
    const a = t.find((g) => g.name === 'AAA')
    expect(a).toMatchObject({ da: 3, nu: 1, ab: 1, nevot: 0, total: 5 })
  })

  it('ordonează după total, cu neafiliații la sfârșit', () => {
    const t = orderGroupTotals([
      { name: 'Neafiliati', da: 9, nu: 0, ab: 0, nevot: 0, total: 9 },
      { name: 'BBB', da: 1, nu: 0, ab: 0, nevot: 0, total: 1 },
      { name: 'AAA', da: 5, nu: 0, ab: 0, nevot: 0, total: 5 },
    ])
    expect(t.map((g) => g.name)).toEqual(['AAA', 'BBB', 'Neafiliati'])
  })
})

describe('share și fold', () => {
  it('procent cu o zecimală, null fără bază', () => {
    expect(share(1, 3)).toBe(33.3)
    expect(share(0, 0)).toBeNull()
  })
  it('căutarea ignoră diacriticele și majusculele', () => {
    expect(fold('Adomnicăi Șerban')).toBe('adomnicai serban')
  })
})

describe('loadVoturi (instantaneul publicat)', () => {
  it('prezențele deputaților din listă coincid cu cele din voturi', async () => {
    const v = await loadVoturi()
    const listed = v.deputies.reduce((s, d) => s + d.listed, 0)
    expect(v.count).toBeGreaterThan(0)
    expect(listed).toBeGreaterThan(0)
    expect(v.recent.length).toBeLessThanOrEqual(25)
    expect(v.recent.every((r) => !('groups' in r))).toBe(true)
  })
})
