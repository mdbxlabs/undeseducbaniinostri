import { describe, expect, it } from 'vitest'
import { eurPerTonne, rebased } from './bread'

describe('lanțul pâinii', () => {
  it('prețul mediu pe tonă se rotunjește exact și lipsește fără cantitate', () => {
    expect(eurPerTonne({ eur: '1001', tone: '2' })).toBe('501')
    expect(eurPerTonne({ eur: '10', tone: '0' })).toBeNull()
    expect(eurPerTonne(undefined)).toBeNull()
  })

  it('indicele se rebazează și rămâne lipsă fără an de bază', () => {
    expect(rebased({ '2021': '119.89', '2022': '188.18' }, 2021, 2022)).toBe('157.0')
    expect(rebased({ '2022': '188.18' }, 2021, 2022)).toBeNull()
  })
})
