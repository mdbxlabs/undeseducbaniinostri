import { describe, expect, it } from 'vitest'
import { daysToLaw, medianDays, outcome } from './legislative'

describe('outcome', () => {
  it('lege doar când fișa dă numărul legii', () => {
    expect(outcome({ law: { number: 1, date: '2026-01-01' }, stage: 'A devenit Legea nr.1' })).toBe(
      'lege',
    )
    expect(outcome({ law: null, stage: 'Trimis la promulgare' })).toBe('in_curs')
  })
  it('respinse, retrase sau clasate sunt oprite', () => {
    expect(outcome({ law: null, stage: 'Respins de ambele Camere' })).toBe('oprita')
    expect(outcome({ law: null, stage: 'Retras de către iniţiator' })).toBe('oprita')
  })
})

describe('daysToLaw și medianDays', () => {
  it('numără zilele calendaristice dintre înregistrare și lege', () => {
    expect(daysToLaw({ registered: '2024-12-17', law: { number: 1, date: '2025-10-23' } })).toBe(
      310,
    )
    expect(daysToLaw({ registered: null, law: { number: 1, date: '2025-10-23' } })).toBeNull()
  })
  it('mediana rotunjită în sus, null pentru nimic', () => {
    expect(medianDays([3, 1, 2])).toBe(2)
    expect(medianDays([1, 2])).toBe(2)
    expect(medianDays([])).toBeNull()
  })
})
