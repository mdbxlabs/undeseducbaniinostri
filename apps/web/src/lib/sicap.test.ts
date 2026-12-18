import { describe, expect, it } from 'vitest'
import { addLei, committed, quarterTotal, type SicapSnapshot } from './sicap'

// Instantaneu sintetic, construit în test (nu date reale).
const snap = {
  quarters: {
    '2025-T1': {
      contract: [
        { tip: 'Lucrari', contracte: 2, valoare: '1000.10', faraValoare: 0 },
        { tip: 'Servicii', contracte: 1, valoare: '0.95', faraValoare: 1 },
      ],
      'acord-cadru': [{ tip: 'Furnizare', contracte: 1, valoare: '999999999999', faraValoare: 0 }],
    },
  },
} as unknown as SicapSnapshot

describe('SICAP', () => {
  it('adună exact, în bani întregi', () => {
    expect(addLei(['0.1', '0.2'])).toBe('0.30')
    expect(addLei(['3577156660', '1'])).toBe('3577156661')
    expect(addLei([])).toBe('0')
  })

  it('totalul trimestrului ține măsurile separate', () => {
    expect(quarterTotal(snap, '2025-T1', 'contract')).toEqual({
      contracte: 3,
      valoare: '1001.05',
      faraValoare: 1,
    })
    expect(quarterTotal(snap, '2025-T1', 'subsecvent').valoare).toBe('0')
    expect(quarterTotal(snap, '2025-T1', 'acord-cadru').valoare).toBe('999999999999')
  })

  it('contractat efectiv nu include plafoanele acordurilor-cadru', () => {
    const z = { contracte: 0, valoare: '0', faraValoare: 0 }
    expect(
      committed({
        contract: { ...z, valoare: '10' },
        subsecvent: { ...z, valoare: '5.5' },
      }),
    ).toBe('15.50')
  })
})
