import { describe, expect, it } from 'vitest'
import { addKm } from './motorways'

describe('addKm', () => {
  it('adună exact, cu o zecimală, fără float', () => {
    expect(addKm('1416.8', '139.9')).toBe('1556.7')
    expect(addKm('0.1', '0.2')).toBe('0.3') // cu float ar fi 0.30000000000000004
    expect(addKm('0.0', '0.0')).toBe('0.0')
    expect(addKm('99.9', '0.1')).toBe('100.0')
  })
})
