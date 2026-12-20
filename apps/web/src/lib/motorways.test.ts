import { describe, expect, it } from 'vitest'
import { addKm, contractsByRef, refsInTitle } from './motorways'

describe('addKm', () => {
  it('adună exact, cu o zecimală, fără float', () => {
    expect(addKm('1416.8', '139.9')).toBe('1556.7')
    expect(addKm('0.1', '0.2')).toBe('0.3') // cu float ar fi 0.30000000000000004
    expect(addKm('0.0', '0.0')).toBe('0.0')
    expect(addKm('99.9', '0.1')).toBe('100.0')
  })
})

describe('refsInTitle', () => {
  it('ia autostrada doar când titlul spune „autostradă”', () => {
    expect(
      refsInTitle('Lucrări de întreținere pe Autostrada A2 București-Fundulea, Lotul 1'),
    ).toEqual(['A2'])
    expect(refsInTitle('Drum de legătură între A1 și DN 7 (DJ 711 A)')).toEqual([])
    expect(refsInTitle('întreținere – D.R.D.P. Constanța – lot 2 – Autostrada A2+A4')).toEqual([
      'A2',
      'A4',
    ])
    expect(refsInTitle('Drum expres Craiova-Pitești DEx12, secțiunea 1')).toEqual(['DEx12'])
    expect(refsInTitle('Autostrada A10 și DEx12')).toEqual(['A10'])
    expect(
      refsInTitle('Proiectare si Executie „Drum de legatura Autostrada A1 Arad - DN69”'),
    ).toEqual([])
    expect(
      refsInTitle('Drum expres pentru realizarea conexiunii dintre Autostrada A3 (Zona Turda)'),
    ).toEqual([])
  })
})

describe('contractsByRef', () => {
  // Contracte SINTETICE.
  const snap = {
    columns: ['notice', 'year', 'title', 'winner', 'valueEur', 'url'],
    winners: [
      ['123', 'Firma Unu'],
      [null, 'Firma Doi'],
    ] as [string | null, string | null][],
    rows: [
      ['1', 2024, 'Autostrada A1 lot 1', 0, '0.10', 'ted.europa.eu/1'],
      ['2', 2025, 'Autostrada A1 lot 2', 1, '0.20', 'ted.europa.eu/2'],
      ['3', 2025, 'Autostrada A1 lot 3', null, null, 'ted.europa.eu/3'],
      ['4', 2025, 'Drum județean DJ1', 0, '9.99', 'ted.europa.eu/4'],
    ],
  }
  it('adună exact, numără și lipsurile, ordonează după valoare', () => {
    const r = contractsByRef(snap)
    expect(Object.keys(r)).toEqual(['A1'])
    expect(r.A1?.count).toBe(3)
    expect(r.A1?.withValue).toBe(2)
    expect(r.A1?.totalEur).toBe('0.30')
    expect(r.A1?.top.map((t) => t.winner)).toEqual(['Firma Doi', 'Firma Unu'])
    expect(r.A1?.top[0]?.url).toBe('https://ted.europa.eu/2')
  })
})
