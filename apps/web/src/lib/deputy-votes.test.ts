import { describe, expect, it } from 'vitest'
import { votesOf } from './deputies'

// Date sintetice.
const votes = [
  { id: '1', at: '2025-01-01T10:00', subject: 'Lege A', cast: 'd.n' },
  { id: '2', at: '2025-02-01T10:00', subject: 'Lege B', cast: '.a-' },
]

describe('votesOf', () => {
  it('dă votul de pe poziția deputatului, cele mai noi întâi, și sare peste cele fără el', () => {
    expect(votesOf(votes, '3', '').rows.map((r) => r.option)).toEqual(['nevot', 'nu'])
    expect(votesOf(votes, '1', '').total).toBe(1)
    expect(votesOf(votes, '3', 'lege a').rows.map((r) => r.id)).toEqual(['1'])
  })
})
