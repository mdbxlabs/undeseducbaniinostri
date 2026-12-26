import { describe, expect, it } from 'vitest'
import { byAnnualChange, type LivingItem } from './living'

const item = (id: string, annual: string | null): LivingItem => ({
  id,
  group: 'mancare',
  price: {
    month: '2030-01',
    ro: { annual, since2021: null },
    ue: { annual: null, since2021: null },
  },
  level: null,
  trade: null,
})

describe('costul traiului', () => {
  it('ordonează descrescător și omite valorile lipsă', () => {
    const out = byAnnualChange([item('a', '-8.3'), item('b', null), item('c', '37.9')])
    expect(out.map((r) => r.item.id)).toEqual(['c', 'a'])
  })
})
