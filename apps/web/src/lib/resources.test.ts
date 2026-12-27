import { describe, expect, it } from 'vitest'
import { latest, mixShares } from './resources'

describe('resurse', () => {
  it('ia ultimul an și ordonează sursele după pondere', () => {
    expect(latest({ '2030': { a: '1' }, '2029': { a: '2' } })?.year).toBe('2030')
    expect(mixShares({ total: '200', apa: '50', nuclear: '100' })).toEqual([
      { id: 'nuclear', pct: 50 },
      { id: 'apa', pct: 25 },
    ])
    expect(mixShares({ apa: '1' })).toEqual([])
  })
})
