import { describe, expect, it } from 'vitest'
import { byCounty } from './deputies-by-county'

describe('deputați pe județe', () => {
  it('grupează pe circumscripție și lasă afară mandatele fără circumscripție', () => {
    const c = (number: number, name: string) => ({ number, name })
    const out = byCounty([
      {
        id: '1',
        name: 'G1',
        deputies: [
          { id: 'b', name: 'B', circumscription: c(2, 'ARAD') },
          { id: 'x', name: 'X', circumscription: null },
        ],
      },
      { id: '2', name: 'G2', deputies: [{ id: 'a', name: 'A', circumscription: c(2, 'ARAD') }] },
    ])
    expect(out).toHaveLength(1)
    expect(out[0]?.people.map((p) => p.name)).toEqual(['A', 'B'])
  })
})
