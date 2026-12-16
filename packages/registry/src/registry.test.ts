import { describe, expect, it } from 'vitest'
import { registrySchema, sources } from './index'

describe('registrul surselor', () => {
  it('se validează', () => {
    expect(sources.length).toBeGreaterThan(0)
  })

  it('respinge o sursă activă neverificată', () => {
    const [first] = sources
    const bad = { sources: [{ ...first, status: 'activ', verifiedAt: null }] }
    expect(registrySchema.safeParse(bad).success).toBe(false)
  })

  it('respinge id-uri duplicate', () => {
    const [first] = sources
    expect(registrySchema.safeParse({ sources: [first, first] }).success).toBe(false)
  })

  it('fiecare sursă spune ce NU măsoară', () => {
    for (const s of sources) {
      expect(s.notMeasured.ro.length).toBeGreaterThan(10)
      expect(s.notMeasured.en.length).toBeGreaterThan(10)
    }
  })
})
