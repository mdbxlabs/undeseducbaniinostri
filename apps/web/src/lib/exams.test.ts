import { describe, expect, it } from 'vitest'
import { countyRanking, type Exams, percent } from './exams'

const bac = (passed: number) => ({ present: 10, passed })

describe('examene', () => {
  it('ordonează județele după reușita la bacalaureat', () => {
    const data: Exams = {
      sourceId: 'mec-examene',
      fetchedAt: '',
      urls: [],
      bac: { '2030': { total: bac(5), residence: {}, counties: { A: bac(4), B: bac(9) } } },
      en: {},
    }
    expect(countyRanking(data)?.rows.map((r) => r.county)).toEqual(['B', 'A'])
  })
  it('nu împarte la zero', () => {
    expect(percent(0, 0)).toBe(0)
  })
})
