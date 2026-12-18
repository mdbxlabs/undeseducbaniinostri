import { describe, expect, it } from 'vitest'
import { toCsv } from './export'

describe('toCsv', () => {
  it('pune între ghilimele virgulele, ghilimelele și rândurile noi, și lasă null gol', () => {
    const csv = toCsv(
      ['a', 'b', 'c'],
      [
        { a: 'x,y', b: 'spune "da"', c: null },
        { a: 1, b: 'l1\nl2', c: '0' },
      ],
    )
    expect(csv).toBe('a,b,c\r\n"x,y","spune ""da""",\r\n1,"l1\nl2",0\r\n')
  })
  it('null nu devine 0: celula e goală, iar "0" rămâne "0"', () => {
    expect(toCsv(['v'], [{ v: null }, { v: '0' }])).toBe('v\r\n\r\n0\r\n')
  })
})
