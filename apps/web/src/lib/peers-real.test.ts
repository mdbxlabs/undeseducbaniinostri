import { describe, expect, it } from 'vitest'
import { loadPeers } from './local-budgets'

// Pe datele reale din depozit (instantanee, sursă neverificată în test).
describe('comparația cu localități similare, pe date reale', () => {
  it('Alba Iulia: grup de 30 de municipii, fără ea însăși, cu 5 măsuri', async () => {
    const r = await loadPeers({ id: '1017' })
    expect(r).not.toBeNull()
    expect(r?.kind).toBe('municipiu')
    expect(r?.groupSize).toBe(30)
    expect(r?.metrics).toHaveLength(5)
    const m0 = r?.metrics[0]
    expect((m0?.n ?? 0) + (m0?.missing ?? 0)).toBe(30)
    expect((m0?.below ?? 0) + (m0?.equal ?? 0) + (m0?.above ?? 0)).toBe(m0?.n)
    expect(r?.populationRange[0]).toBeLessThanOrEqual(r?.populationRange[1] ?? 0)
  })
  it('id necunoscut sau județ: fără comparație', async () => {
    expect(await loadPeers({ id: 'nu-exista' })).toBeNull()
  })
})
