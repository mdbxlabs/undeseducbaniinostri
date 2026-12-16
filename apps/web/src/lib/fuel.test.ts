import { describe, expect, it } from 'vitest'
import {
  annualCost,
  annualLiters,
  eurPerLiter,
  firstWeekOfMonth,
  latestRo,
  leiPerLiter,
  parseInput,
  type Week,
} from './fuel'

describe('conversii exacte', () => {
  it('euro pe litru și lei pe litru', () => {
    expect(eurPerLiter('1672.17')).toBe('1.67217')
    // 1,67217 € / 0,1869473 € pentru un leu = 8,9446... lei
    expect(leiPerLiter('1672.17', '0.1869473')).toBe('8.94')
    expect(leiPerLiter('1000', '0')).toBeNull()
  })
  it('costul anual', () => {
    expect(annualCost('12000', '6.5', '8.94')).toBe('6973.20')
    expect(annualLiters('12000', '6.5')).toBe('780')
  })
})

describe('parseInput', () => {
  it('acceptă formatul românesc', () => {
    expect(parseInput('12.000')).toBe('12000')
    expect(parseInput('6,5')).toBe('6.5')
    expect(parseInput('1.234,56')).toBe('1234.56')
    expect(parseInput('8.94')).toBe('8.94')
  })
  it('respinge textul gol, zero și literele', () => {
    expect(parseInput('')).toBeNull()
    expect(parseInput('0')).toBeNull()
    expect(parseInput('abc')).toBeNull()
  })
})

// Săptămâni sintetice, construite în test.
const w = (date: string, ro: string | null): Week => ({
  date,
  roPetrol: ro,
  roDiesel: ro,
  roRate: ro ? '0.2' : null,
  euPetrol: '1',
  euDiesel: '1',
})

it('prima săptămână din lună și ultima cu date românești', () => {
  const weeks = [
    w('2026-01-05', '1'),
    w('2026-01-12', '2'),
    w('2026-02-02', '3'),
    w('2026-02-09', null),
  ]
  expect(firstWeekOfMonth(weeks, '2026-01-01').map((x) => x.date)).toEqual([
    '2026-01-05',
    '2026-02-02',
  ])
  expect(latestRo(weeks)?.date).toBe('2026-02-02')
})
