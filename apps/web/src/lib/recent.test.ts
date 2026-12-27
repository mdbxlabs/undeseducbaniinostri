import { describe, expect, it } from 'vitest'
import { loadRecent, periodLabel } from './recent'

describe('cifre recente', () => {
  it('etichete de perioadă', () => {
    expect(periodLabel('2026-Q3')).toBe('T3 2026')
    expect(periodLabel('2026-10')).toBe('10.2026')
  })

  it('instantaneul din depozit respectă schema', async () => {
    const d = await loadRecent()
    expect(Array.isArray(d.series)).toBe(true)
  })
})
