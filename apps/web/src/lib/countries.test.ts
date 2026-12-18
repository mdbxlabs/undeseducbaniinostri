import { describe, expect, it } from 'vitest'
import { availableMembers, compareSeries, parseCountries, serializeCountries } from './countries'

describe('parseCountries', () => {
  it('păstrează doar membrii UE, fără România, fără dubluri, cel mult trei', () => {
    expect(parseCountries('it,PL,RO,XX,IT,DE,FR')).toEqual(['IT', 'PL', 'DE'])
  })
  it('ignoră valorile care nu sunt text', () => {
    expect(parseCountries(undefined)).toEqual([])
    expect(parseCountries(42)).toEqual([])
  })
  it('acceptă codul Eurostat pentru Grecia', () => {
    expect(parseCountries('EL,GR')).toEqual(['EL'])
  })
})

describe('compareSeries', () => {
  it('pune media UE prima și dă fiecărei țări o linie diferită', () => {
    const s = compareSeries(['IT', 'HU'])
    expect(s.map((x) => x.geo)).toEqual(['EU27_2020', 'IT', 'HU'])
    expect(new Set(s.map((x) => x.dash)).size).toBe(3)
  })
})

it('serializeCountries și availableMembers', () => {
  expect(serializeCountries([])).toBeUndefined()
  expect(serializeCountries(['IT', 'PL'])).toBe('IT,PL')
  expect(availableMembers(['RO', 'EU27_2020', 'PL', 'BG'])).toEqual(['BG', 'PL'])
})
