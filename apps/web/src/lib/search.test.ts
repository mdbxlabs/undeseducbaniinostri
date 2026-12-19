import { describe, expect, it } from 'vitest'
import { findBills } from './legislative'
import { findWinners } from './procurement'

describe('căutarea unică, pe instantaneele din depozit', () => {
  it('firmele găsite au toate CUI (doar ele au fișă)', async () => {
    const hits = await findWinners('construct', 5, true)
    expect(hits.length).toBeGreaterThan(0)
    for (const h of hits) expect(h.cui).toMatch(/^\d{2,10}$/)
  })
  it('o firmă căutată după CUI exact iese prima', async () => {
    const [first] = await findWinners('construct', 1, true)
    if (!first) throw new Error('nicio firmă')
    const again = await findWinners(first.cui, 3, true)
    expect(again[0]?.cui).toBe(first.cui)
  })
  it('o inițiativă căutată după număr iese prima', async () => {
    const [any] = await findBills('lege', 1, true)
    if (!any) throw new Error('nicio inițiativă')
    const hits = await findBills(any.id, 5, true)
    expect(hits[0]?.id).toBe(any.id)
  })
  it('textul gol nu întoarce nimic', async () => {
    expect(await findBills('   ', 5, true)).toEqual([])
    expect(await findWinners('   ', 5, true)).toEqual([])
  })
})
