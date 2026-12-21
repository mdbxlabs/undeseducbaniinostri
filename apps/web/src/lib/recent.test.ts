import { describe, expect, it } from 'vitest'
import { loadRecent, monthsBetween, periodLabel } from './recent'

describe('cifre recente', () => {
  it('etichete de perioadă', () => {
    expect(periodLabel('2026-Q3')).toBe('T3 2026')
    expect(periodLabel('2026-10')).toBe('10.2026')
  })
  it('decalajul față de o dată de referință, în luni', () => {
    expect(monthsBetween('2025-12', '2026-12')).toBe(12)
    expect(monthsBetween('2026-Q3', '2026-12')).toBe(3)
    expect(monthsBetween('2026-10', '2026-12')).toBe(2)
  })
  it('instantaneul din depozit respectă schema', async () => {
    const d = await loadRecent()
    expect(Array.isArray(d.series)).toBe(true)
  })
})
