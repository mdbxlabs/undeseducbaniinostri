import { afterEach, describe, expect, it } from 'vitest'
import { countRows, resetRowCounts } from './catalog'

// Seturi sintetice, construite aici: verifică doar ordinea și memorarea, nu date reale.
function fakeSets(log: string[]) {
  let active = 0
  let peak = 0
  const make = (name: string, n: number) => ({
    name,
    rows: async () => {
      active++
      peak = Math.max(peak, active)
      log.push(name)
      await new Promise((r) => setTimeout(r, 5))
      active--
      return Array.from({ length: n }, () => ({}))
    },
  })
  return { sets: [make('a', 3), make('b', 0), make('c', 7)], peak: () => peak }
}

afterEach(() => resetRowCounts())

describe('numărarea rândurilor din catalog', () => {
  it('materializează seturile pe rând, nu în paralel', async () => {
    const log: string[] = []
    const { sets, peak } = fakeSets(log)
    const counts = await countRows(sets)
    expect([...counts]).toEqual([
      ['a', 3],
      ['b', 0],
      ['c', 7],
    ])
    expect(peak()).toBe(1)
  })

  it('numără o singură dată pe proces', async () => {
    const log: string[] = []
    const { sets } = fakeSets(log)
    await countRows(sets)
    await countRows(sets)
    expect(log).toEqual(['a', 'b', 'c'])
  })
})
