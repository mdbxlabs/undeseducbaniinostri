import { expect, it } from 'vitest'
import { completeYear, kmAt, type RoadRegions } from './road-regions'

// Date sintetice, construite în test.
const d = (series: RoadRegions['series']): RoadRegions => ({
  sourceId: 'eurostat-indicatori',
  dataset: 'tran_r_net',
  url: 'u',
  fetchedAt: 'f',
  unit: 'km',
  years: [2023, 2024],
  series,
})
const all = (y: string, v: string) =>
  Object.fromEntries(
    ['RO11', 'RO12', 'RO21', 'RO22', 'RO31', 'RO32', 'RO41', 'RO42'].map((r) => [
      r,
      { [y]: [v, null] },
    ]),
  ) as RoadRegions['series']

it('anul complet ignoră anii în care lipsește o regiune', () => {
  const s = all('2023', '10')
  ;(s.RO11 as Record<string, [string | null, string | null]>)['2024'] = ['12', null]
  expect(completeYear(d(s))).toBe(2023)
  expect(kmAt(d(s), 'RO11', 2024)).toBe('12')
  expect(kmAt(d(s), 'RO12', 2024)).toBeNull()
})
