import { describe, expect, it } from 'vitest'
import { formatDecimal, formatPercent, roundDecimal, shiftDecimal } from './decimal'

describe('zecimale exacte', () => {
  it('rotunjește corect, inclusiv cazurile clasice de float', () => {
    expect(roundDecimal('1.005', 2)).toBe('1.01') // în float ar da 1.00
    expect(roundDecimal('2.45', 1)).toBe('2.5')
    expect(roundDecimal('9.99', 1)).toBe('10.0')
    expect(roundDecimal('-0.04', 1)).toBe('0.0')
    expect(roundDecimal('-2.45', 1)).toBe('-2.5')
    expect(roundDecimal('123456789012345678.9', 0)).toBe('123456789012345679')
  })

  it('mută virgula fără erori', () => {
    expect(shiftDecimal('123456.7', 3)).toBe('123.4567')
    expect(shiftDecimal('5', 3)).toBe('0.005')
    expect(shiftDecimal('1000', 3)).toBe('1')
  })

  it('formatează după limbă', () => {
    expect(formatDecimal('1234567.891', 1, 'ro')).toBe('1.234.567,9')
    expect(formatDecimal('1234567.891', 1, 'en')).toBe('1,234,567.9')
    expect(formatPercent('43.3', 'ro')).toBe('43,3 %')
    expect(formatPercent('43.3', 'en')).toBe('43.3%')
  })

  it('refuză ce nu e număr', () => {
    expect(() => roundDecimal('NaN', 1)).toThrow()
    expect(() => roundDecimal('1e5', 1)).toThrow()
  })
})
