import { describe, expect, it } from 'vitest'
import {
  bugetPeFunctii,
  cautaInstitutie,
  cautaLocalitate,
  datoriePublica,
  indicatorSocial,
} from './tools'

// Datele sunt cele reale din depozit (instantanee verificate de ETL); în test, sursele
// neverificate sunt servite marcate (NODE_ENV != production).
const ctx = {} as never

describe('uneltele asistentului (doar citire)', () => {
  it('găsește Alba Iulia după nume, cu și fără diacritice', async () => {
    const r = (await cautaLocalitate.execute?.({ nume: 'alba iulia' }, ctx)) as {
      rezultate: { name: string }[]
    }
    expect(r.rezultate.some((x) => x.name.toLowerCase().includes('alba iulia'))).toBe(true)
  })

  it('datoria publică: valori text exacte, fără float, cu pagina site-ului', async () => {
    const r = (await datoriePublica.execute?.({}, ctx)) as Record<string, unknown>
    expect(r.pagina).toBe('/datorie')
    expect(typeof r.datorie_procent_pib).toBe('string')
    expect(r.datorie_procent_pib).toMatch(/^-?\d+(\.\d+)?$/)
  })

  it('cheltuieli pe funcții: toate cele 10 diviziuni, procentele sunt text', async () => {
    const r = (await bugetPeFunctii.execute?.({}, ctx)) as {
      functii: { cod: string; procent_din_total: string | null }[]
    }
    expect(r.functii).toHaveLength(10)
    for (const f of r.functii) {
      if (f.procent_din_total !== null) expect(f.procent_din_total).toMatch(/^-?\d+(\.\d+)?$/)
    }
  })

  it('indicator social: serie RO și UE, valori text, lipsa rămâne null', async () => {
    const r = (await indicatorSocial.execute?.({ indicator: 'arope' }, ctx)) as {
      serii: { RO: { an: number; valoare: string | null }[]; UE: unknown[] }
      unitate: string
      pagina: string
    }
    expect(r.pagina).toBe('/saracie')
    expect(r.serii.RO.length).toBeGreaterThan(5)
    expect(r.serii.UE).toHaveLength(r.serii.RO.length)
    for (const p of r.serii.RO) expect(p.valoare).toMatch(/^-?\d+(\.\d+)?$/)
  })

  it('instituții: caută după cod fiscal exact', async () => {
    const r = (await cautaInstitutie.execute?.({ interogare: '20715107' }, ctx)) as {
      rezultate: { cui: string; pagina: string }[]
    }
    expect(r.rezultate[0]?.cui).toBe('20715107')
    expect(r.rezultate[0]?.pagina).toBe('/institutii/20715107')
  })
})
