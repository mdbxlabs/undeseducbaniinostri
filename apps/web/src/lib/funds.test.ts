import { describe, expect, it } from 'vitest'
import { euTotal, type FundsData, loadFunds, shareOfTotal } from './funds'

const d = (rows: FundsData['rows']): FundsData => ({
  sourceId: 'ue-coeziune',
  url: 'https://exemplu.test',
  fetchedAt: '2026-01-01T00:00:00+00:00',
  currency: 'EUR',
  rows,
  verified: false,
})
const r = (ms: string, eu: string | null) => ({
  ms,
  fund: 'ERDF' as const,
  eu_amount: eu,
  total_amount: null,
  total_eligible_expenditure: null,
  referenceDate: null,
})

describe('fonduri UE (date sintetice)', () => {
  it('ponderea se calculează cu numere întregi, o zecimală', () => {
    expect(shareOfTotal('12376137876.00', '100000000000.00')).toBe('12.4')
    expect(shareOfTotal('1', '3')).toBe('33.3')
    expect(shareOfTotal('1', '10000')).toBe('0.0')
    expect(shareOfTotal('1', '1000')).toBe('0.1')
  })
  it('lipsa rămâne lipsă, nu zero', () => {
    expect(shareOfTotal(null, '10')).toBeNull()
    expect(shareOfTotal('5', null)).toBeNull()
    expect(shareOfTotal('5', '0')).toBeNull()
  })
  it('totalul UE nu se calculează dacă vreun stat nu are valoare', () => {
    expect(euTotal(d([r('RO', '10.50'), r('BG', '20')]), 'ERDF', 'eu_amount')).toBe('30')
    expect(euTotal(d([r('RO', '10'), r('BG', null)]), 'ERDF', 'eu_amount')).toBeNull()
  })
  it('instantaneul din depozit respectă schema', async () => {
    const data = await loadFunds()
    expect(data.currency).toBe('EUR')
  })
})
