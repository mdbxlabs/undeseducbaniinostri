import { describe, expect, it } from 'vitest'
import { longDate, longPeriod } from './dates'

describe('date pentru cititor', () => {
  it('scrie luna în cuvinte', () => {
    expect(longDate('2026-12-18T10:00:00Z')).toBe('18 decembrie 2026')
    expect(longDate('–')).toBe('–')
    expect(longPeriod('2026-11')).toBe('noiembrie 2026')
    expect(longPeriod('2026-Q3')).toBe('trimestrul 3 din 2026')
  })
})
