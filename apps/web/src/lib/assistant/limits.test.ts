import { describe, expect, it } from 'vitest'
import { RateLimiter } from './limits'

describe('RateLimiter', () => {
  it('limitează pe IP într-o oră și se resetează după', () => {
    const r = new RateLimiter({ perIpPerHour: 2, perDay: 100 })
    const t = new Date('2026-12-11T10:00:00Z')
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('a', t)).toBe(false)
    expect(r.allow('b', t)).toBe(true)
    expect(r.allow('a', new Date('2026-12-11T11:01:00Z'))).toBe(true)
  })
  it('are un plafon zilnic global', () => {
    const r = new RateLimiter({ perIpPerHour: 100, perDay: 2 })
    const t = new Date('2026-12-11T10:00:00Z')
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('b', t)).toBe(true)
    expect(r.allow('c', t)).toBe(false)
    expect(r.allow('c', new Date('2026-12-12T00:00:01Z'))).toBe(true)
  })
})
