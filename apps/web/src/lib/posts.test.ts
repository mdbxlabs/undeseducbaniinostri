import { describe, expect, it } from 'vitest'
import { yearChange } from './posts'

const row = (month: string, total: number) => ({ month, total, central: total, local: 0 })

describe('posturi ocupate', () => {
  it('compară cu aceeași lună a anului trecut', () => {
    expect(yearChange([row('2029-05', 10), row('2030-04', 9), row('2030-05', 7)])?.diff).toBe(-3)
  })
  it('nu inventează diferența când luna lipsește', () => {
    expect(yearChange([row('2030-05', 7)])?.diff).toBeUndefined()
  })
})
