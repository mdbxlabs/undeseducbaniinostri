import { describe, expect, it } from 'vitest'
import { furnizorSchema } from './ai-furnizori'
import { aiProviders } from './index'

const baza = {
  id: 'test',
  name: 'Furnizor de test',
  authentication: 'api-key',
  browserAccess: 'unverified',
  retention: 'unknown',
  training: 'unknown',
  processingRegions: [],
  endpoint: null,
  dpaUrl: null,
  privacyPolicyUrl: null,
  termsUrl: null,
  verifiedAt: null,
  enabled: false,
  note: 'sintetic',
} as const

describe('evidența furnizorilor AI', () => {
  it('niciun furnizor din evidență nu este activat la lansare', () => {
    expect(aiProviders.length).toBeGreaterThan(0)
    expect(aiProviders.filter((p) => p.enabled)).toEqual([])
  })
  it('un furnizor neverificat poate exista, dar nu poate fi activat', () => {
    expect(furnizorSchema.safeParse(baza).success).toBe(true)
    expect(furnizorSchema.safeParse({ ...baza, enabled: true }).success).toBe(false)
  })
  it('activarea cere toate câmpurile de verificare', () => {
    const complet = {
      ...baza,
      enabled: true,
      browserAccess: 'supported',
      retention: 'zero',
      training: 'disabled',
      processingRegions: ['UE'],
      endpoint: 'https://api.example.test/v1',
      privacyPolicyUrl: 'https://example.test/privacy',
      termsUrl: 'https://example.test/terms',
      verifiedAt: '2027-01-01',
    }
    expect(furnizorSchema.safeParse(complet).success).toBe(true)
    expect(furnizorSchema.safeParse({ ...complet, retention: 'unknown' }).success).toBe(false)
  })
})
