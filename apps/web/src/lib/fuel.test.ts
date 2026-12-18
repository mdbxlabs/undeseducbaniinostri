import { describe, expect, it } from 'vitest'
import {
  annualCost,
  annualLiters,
  eurPerLiter,
  type FuelData,
  firstWeekOfMonth,
  latestRo,
  leiPerLiter,
  parseInput,
  trimFuel,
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

describe('trimFuel', () => {
  // Date sintetice, construite aici: nu provin din nicio sursă.
  const w = (date: string, ro: string | null): Week => ({
    date,
    roPetrol: ro,
    roDiesel: ro,
    roRate: ro ? '0.2' : null,
    euPetrol: '1000.00',
    euDiesel: '1000.00',
  })
  const data: FuelData = {
    fetchedAt: '2026-01-01',
    url: 'https://example.test/',
    verified: true,
    weeks: [
      w('2007-12-03', '900.00'),
      w('2008-01-07', '1000.00'),
      w('2008-01-14', '1001.00'),
      w('2008-02-04', '1002.00'),
      w('2008-02-11', null),
    ],
  }

  it('păstrează prima săptămână din lună și ultima cu prețuri pentru România', () => {
    const t = trimFuel(data)
    expect(t?.weeks.map((x) => x.date)).toEqual(['2008-01-07', '2008-02-04'])
  })

  it('păstrează ultima săptămână dacă nu e prima din lună', () => {
    const t = trimFuel({ ...data, weeks: [...data.weeks, w('2008-02-18', '1003.00')] })
    expect(t?.weeks.map((x) => x.date)).toEqual(['2008-01-07', '2008-02-04', '2008-02-18'])
  })

  it('nu schimbă ce afișează pagina', () => {
    const t = trimFuel(data) as FuelData
    expect(latestRo(t.weeks)).toEqual(latestRo(data.weeks))
    expect(firstWeekOfMonth(t.weeks, '2008-01-01')).toEqual(
      firstWeekOfMonth(data.weeks, '2008-01-01'),
    )
  })

  it('lasă null neschimbat', () => {
    expect(trimFuel(null)).toBeNull()
  })
})
