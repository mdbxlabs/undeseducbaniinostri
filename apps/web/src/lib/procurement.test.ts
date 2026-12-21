import { describe, expect, it } from 'vitest'
import { SumByCurrency, snapshotSchema } from './procurement'

describe('SumByCurrency', () => {
  it('adună exact, pe monedă, cu RON primul', () => {
    const s = new SumByCurrency()
    s.add('0.10', 'EUR')
    s.add('0.20', 'EUR')
    s.add('16492762.35', 'RON')
    s.add('1', 'RON')
    expect(s.result()).toEqual({ RON: '16492763.35', EUR: '0.30' })
    expect(Object.keys(s.result())[0]).toBe('RON')
  })
  it('numără lipsurile fără să le facă zero', () => {
    const s = new SumByCurrency()
    s.add(null, 'RON')
    s.add('5', null)
    expect(s.result()).toEqual({})
    expect(s.missing).toBe(2)
  })
})

const base = {
  sourceId: 'ted-ro',
  url: 'https://api.ted.europa.eu/v3/notices/search',
  query: 'buyer-country=ROU',
  fetchedAt: '2026-12-17T10:00:00+00:00',
  months: {},
  missingMonths: [],
  buyers: [['11080242', 'Primăria Test']],
  winners: [['111', 'Firma A']],
}
const row = [
  '1-2026',
  '2026-01-02',
  'can-standard',
  'open',
  [0],
  [0],
  '1000.5',
  'RON',
  null,
  null,
  ['33'],
]

describe('instantaneul TED', () => {
  it('acceptă și formatul vechi, fără chitanțe', () => {
    const snap = snapshotSchema.parse({ ...base, notices: [row] })
    expect(snap.fetches).toEqual([])
    expect(snap.notices[0]?.[11]).toBeUndefined()
  })
  it('leagă fiecare anunț de descărcarea lui', () => {
    const snap = snapshotSchema.parse({
      ...base,
      fetches: [{ id: 'a'.repeat(64), url: base.url, status: 'ok', license: 'Ordonanța 1/2025' }],
      notices: [
        [...row, 0],
        [...row.slice(0, 11), null],
      ],
    })
    expect(snap.notices[0]?.[11]).toBe(0)
    expect(snap.notices[1]?.[11]).toBeNull()
    expect(snap.fetches[0]?.id).toHaveLength(64)
  })
})
