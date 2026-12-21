import { describe, expect, it } from 'vitest'
import { compareDecimal, divRound, median, perCapita, percent, toBani } from './money'

describe('bani exacți', () => {
  it('convertește în bani', () => {
    expect(toBani('12.5')).toBe(1250n)
    expect(toBani('-0.01')).toBe(-1n)
    expect(toBani('424339316.37')).toBe(42433931637n)
    expect(() => toBani('1e3')).toThrow()
  })
  it('rotunjește corect împărțirea', () => {
    expect(divRound(5n, 2n)).toBe(3n)
    expect(divRound(-5n, 2n)).toBe(-3n)
    expect(divRound(4n, 3n)).toBe(1n)
  })
  it('calculează pe locuitor', () => {
    expect(perCapita('424339316.37', 74481)).toBe('5697')
    expect(perCapita(null, 100)).toBeNull()
    expect(perCapita('100', null)).toBeNull()
  })
  it('calculează procente', () => {
    expect(percent('1', '3')).toBe('33.3')
    expect(percent('2', '3')).toBe('66.7')
    expect(percent('1', '0')).toBeNull()
  })
  it('mediana', () => {
    expect(median(['3', '1', '2'])).toBe('2')
    expect(median(['1', '2'])).toBe('2')
    expect(median([])).toBeNull()
  })
  it('compară zecimale', () => {
    expect(compareDecimal('10.5', '9.99')).toBe(1)
    expect(compareDecimal('-1', '0')).toBe(-1)
  })
})
