import { describe, expect, it } from 'vitest'
import { SumByCurrency } from './procurement'

describe('SumByCurrency', () => {
  it('adună exact, pe monedă, cu RON primul', () => {
    const s = new SumByCurrency()
    s.add('0.10', 'EUR')
    s.add('0.20', 'EUR')
    s.add('16492762.35', 'RON')
    s.add('1', 'RON')
    expect(s.result()).toEqual({ RON: '16492763.35', EUR: '0.30' })
    expect(Object.keys(s.result())[0]).toBe('RON')
  })
  it('numără lipsurile fără să le facă zero', () => {
    const s = new SumByCurrency()
    s.add(null, 'RON')
    s.add('5', null)
    expect(s.result()).toEqual({})
    expect(s.missing).toBe(2)
  })
})
