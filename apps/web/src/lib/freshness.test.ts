import { describe, expect, it } from 'vitest'
import { ageInDays, classify, collectFetches, dayForm, freshnessOf } from './freshness'

const now = new Date('2026-12-11T12:00:00Z')

describe('classify (sintetic)', () => {
  it('sub prag e proaspăt, peste prag e întârziat, fără dată e necunoscut', () => {
    expect(classify('lunar', '2026-12-01T00:00:00Z', now)).toEqual({ state: 'fresh', ageDays: 10 })
    expect(classify('lunar', '2026-10-01T00:00:00Z', now).state).toBe('late')
    expect(classify('lunar', null, now)).toEqual({ state: 'unknown', ageDays: null })
  })
  it('pragul exact (45 de zile pentru lunar) încă e proaspăt, 46 e întârziat', () => {
    expect(classify('lunar', '2026-10-27T12:00:00Z', now).state).toBe('fresh') // 45 zile
    expect(classify('lunar', '2026-10-26T12:00:00Z', now).state).toBe('late') // 46 zile
  })
  it('dată invalidă sau din viitor nu devine „proaspăt”', () => {
    expect(classify('anual', 'ieri', now).state).toBe('unknown')
    expect(classify('anual', '2027-01-01T00:00:00Z', now).state).toBe('unknown')
    expect(ageInDays('2027-01-01T00:00:00Z', now)).toBeNull()
  })
})

describe('collectFetches (sintetic)', () => {
  it('ia cea mai recentă dată per sursă și atribuie datele imbricate părintelui', () => {
    const m = collectFetches([
      {
        sourceId: 'a',
        files: {
          x: { fetchedAt: '2026-01-01T00:00:00Z' },
          y: { fetchedAt: '2026-03-01T00:00:00Z' },
        },
        population: { sourceId: 'b', byYear: { fetchedAt: '2026-02-01T00:00:00Z' } },
      },
      { sourceId: 'a', fetchedAt: '2026-02-01T00:00:00Z' },
    ])
    expect(m.get('a')).toBe('2026-03-01T00:00:00Z')
    expect(m.get('b')).toBe('2026-02-01T00:00:00Z')
  })
  it('ignoră date fără sursă sau invalide', () => {
    const m = collectFetches([
      { fetchedAt: '2026-01-01T00:00:00Z' },
      { sourceId: 'c', fetchedAt: 'x' },
    ])
    expect(m.size).toBe(0)
  })
})

describe('freshnessOf', () => {
  it('o sursă fără instantaneu rămâne necunoscută', () => {
    const r = freshnessOf(
      [
        { id: 'a', frequency: 'zilnic' },
        { id: 'z', frequency: 'anual' },
      ],
      new Map([['a', '2026-12-11T00:00:00Z']]),
      now,
    )
    expect(r.map((x) => x.state)).toEqual(['fresh', 'unknown'])
  })
})

describe('dayForm', () => {
  it('română: 1 zi, 5 zile, 19 zile, 20 de zile, 45 de zile, 101 zile, 120 de zile', () => {
    expect([1, 5, 19, 20, 45, 101, 120].map((n) => dayForm(n, 'ro'))).toEqual([
      'one',
      'few',
      'few',
      'many',
      'many',
      'few',
      'many',
    ])
  })
  it('engleză: doar singular la 1', () => {
    expect([1, 2, 45].map((n) => dayForm(n, 'en'))).toEqual(['one', 'few', 'few'])
  })
})
