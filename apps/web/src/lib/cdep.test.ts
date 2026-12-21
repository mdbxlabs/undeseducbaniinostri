import { describe, expect, it } from 'vitest'
import { loadCdep, orderGroups } from './cdep'

describe('componența Camerei', () => {
  it('pune neafiliații la sfârșit, restul după numărul oficial de membri', () => {
    const rows = [
      { id: '0', members: 25, name: 'Neafiliați' },
      { id: '2', members: 62, name: 'B' },
      { id: '1', members: 93, name: 'A' },
    ]
    expect(orderGroups(rows).map((g) => g.id)).toEqual(['1', '2', '0'])
  })

  it('numărul oficial al fiecărui grup coincide cu lista nominală, iar suma cu locurile', async () => {
    const v = await loadCdep()
    for (const g of v.groups) expect(g.deputies.length).toBe(g.members)
    expect(v.groups.reduce((a, g) => a + g.members, 0)).toBe(v.seats)
  })
})
