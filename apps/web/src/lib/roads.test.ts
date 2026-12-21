import { describe, expect, it } from 'vitest'
import { type Award, byYear, topWinners, winnerLabel } from './roads'

// Atribuiri sintetice, construite în test.
const a = (p: Partial<Award>): Award => ({
  notice: 'n',
  year: 2022,
  date: null,
  lot: null,
  title: 't',
  cpv: '45233120',
  category: 'lucrari',
  kind: null,
  winner: 'Firma A',
  winnerId: '1',
  valueEur: '100.50',
  offers: 2,
  framework: false,
  url: null,
  ...p,
})

describe('byYear', () => {
  it('separă autostrăzile, scoate acordurile-cadru și numără valorile lipsă', () => {
    const [s] = byYear([
      a({ kind: 'autostrada', valueEur: '1000.99' }),
      a({ valueEur: '200' }),
      a({ valueEur: null }),
      a({ framework: true, valueEur: '999999' }),
      a({ offers: 1 }),
    ])
    expect(s?.motorway).toBe(1000n)
    expect(s?.other).toBe(300n)
    expect(s?.missingValue).toBe(1)
    expect(s?.framework).toBe(1)
    expect(s?.singleOffer).toBe(1)
    expect(s?.withOffers).toBe(5)
  })
})

it('topWinners grupează după CUI și ignoră acordurile-cadru', () => {
  const t = topWinners(
    [
      a({ valueEur: '10' }),
      a({ valueEur: '5' }),
      a({ winnerId: '2', winner: 'B', valueEur: '12' }),
      a({ framework: true, valueEur: '1000' }),
    ],
    5,
  )
  expect(t.map((x) => [x.name, x.total])).toEqual([
    ['Firma A', 15n],
    ['B', 12n],
  ])
})

it('winnerLabel desparte asocierile', () => {
  expect(winnerLabel('A SRL---B SA')).toBe('A SRL + B SA')
  expect(winnerLabel(null)).toBeNull()
})
