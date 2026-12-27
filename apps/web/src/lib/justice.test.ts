import { describe, expect, it } from 'vitest'
import { compareLatest } from './justice'

describe('justiție', () => {
  it('compară în ultimul an al României', () => {
    const c = compareLatest({
      RO: { '2029': '1.00' },
      AA: { '2029': '3.00' },
      BB: { '2030': '9.00' },
    })
    expect(c?.year).toBe('2029')
    expect(c?.rows.map((r) => r.geo)).toEqual(['AA', 'RO'])
  })
  it('fără date pentru România nu compară', () => {
    expect(compareLatest({ AA: { '2029': '3.00' } })).toBeNull()
  })
})
