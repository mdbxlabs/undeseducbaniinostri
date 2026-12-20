import { describe, expect, it } from 'vitest'
import {
  authorize,
  authorizeSource,
  overdue,
  politiciSchema,
  type Resource,
  resources,
  sources,
} from './index'
import cazuri from './politici.cazuri.json' with { type: 'json' }

const merge = (base: Resource, patch: Record<string, unknown>): Resource => {
  const { policy, ...rest } = patch as { policy?: Record<string, string> }
  return { ...base, ...rest, policy: { ...base.policy, ...policy } } as Resource
}

describe('motorul de politici (cazuri comune cu Python)', () => {
  for (const c of cazuri.cases) {
    it(c.name, () => {
      const r = merge(cazuri.base as Resource, c.patch)
      const d = authorize(r, c.action as never, c.opts as never)
      expect({ ok: d.ok, level: d.level }).toEqual(c.expect)
    })
  }
})

describe('politici.json', () => {
  it('se validează și are id-uri unice', () => {
    expect(resources.length).toBeGreaterThan(20)
    expect(new Set(resources.map((r) => r.id)).size).toBe(resources.length)
  })

  it('fiecare sursă din registru are politică (refuzul implicit nu e o politică)', () => {
    for (const s of sources) {
      expect(
        resources.some((r) => r.id === s.id || r.sourceId === s.id),
        `sursa ${s.id} nu are politică în politici.json`,
      ).toBe(true)
    }
  })

  it('o sursă planificată sau în lucru nu are acquire deschis', () => {
    for (const s of sources.filter((x) => x.status === 'planificat')) {
      for (const r of resources.filter((x) => x.id === s.id || x.sourceId === s.id)) {
        expect(authorize(r, 'acquire').ok, `${r.id} planificată dar cu acquire deschis`).toBe(false)
      }
    }
  })

  it('o sursă activă are cel puțin o resursă care permite afișarea', () => {
    for (const s of sources.filter((x) => x.status === 'activ' && x.id !== 'presa-rss')) {
      expect(authorizeSource(resources, s.id, 'display').ok, `${s.id} nu poate fi afișată`).toBe(
        true,
      )
    }
  })

  it('o sursă fără politică este refuzată', () => {
    expect(authorizeSource(resources, 'nu-exista', 'display').ok).toBe(false)
  })

  it('declarațiile ANI și portalul SEAP sunt blocate pe toate acțiunile', () => {
    for (const id of ['ani-declaratii', 'sicap-portal']) {
      const r = resources.find((x) => x.id === id)
      expect(r?.status).toBe('blocked')
      for (const a of ['acquire', 'classify', 'display', 'redistribute', 'archive'] as const) {
        expect(authorize(r as Resource, a).ok).toBe(false)
      }
    }
  })

  it('nicio testată din presă nu are acquire permis la lansare', () => {
    for (const r of resources.filter((x) => x.sourceId === 'presa-rss')) {
      expect(authorize(r, 'acquire').ok, `${r.id} ar putea fi descărcată`).toBe(false)
    }
  })

  it('factual.ro și leginoi.ro nu se importă', () => {
    for (const id of ['factual-ro', 'leginoi-date']) {
      const r = resources.find((x) => x.id === id) as Resource
      expect(authorize(r, 'acquire').ok).toBe(false)
    }
  })

  it('o resursă permisă fără dovadă este respinsă de schemă', () => {
    const r = structuredClone(resources.find((x) => x.status === 'allowed')) as Resource
    r.evidence = []
    expect(politiciSchema.safeParse({ version: 1, resources: [r] }).success).toBe(false)
  })

  it('o resursă blocată cu display deschis este respinsă de schemă', () => {
    const r = structuredClone(resources.find((x) => x.status === 'blocked')) as Resource
    r.policy.display = 'allowed'
    expect(politiciSchema.safeParse({ version: 1, resources: [r] }).success).toBe(false)
  })

  it('raportează revizuirile depășite, fără să blocheze', () => {
    expect(overdue(resources, '2020-01-01')).toHaveLength(0)
    expect(overdue(resources, '2099-01-01').length).toBeGreaterThan(0)
  })
})
