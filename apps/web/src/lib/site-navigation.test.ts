import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allNavPaths, currentPage, NAV, sectionOf } from './site-navigation'

describe('structura site-ului', () => {
  it('fiecare cale din sitemap.xml apare în meniu (și invers)', () => {
    const src = readFileSync(new URL('../routes/sitemap[.]xml.ts', import.meta.url), 'utf-8')
    const block = /const STATIC = \[([\s\S]*?)\]/.exec(src)?.[1] ?? ''
    const sitemap = [...block.matchAll(/'(\/[^']*)'/g)].map((x) => x[1] as string)
    const nav = new Set(allNavPaths())
    expect(sitemap.filter((p) => !nav.has(p))).toEqual([])
    expect([...nav].filter((p) => !sitemap.includes(p))).toEqual([])
  })
  it('o pagină nu apare în două secțiuni', () => {
    const seen = new Map<string, string>()
    for (const s of NAV)
      for (const p of s.pages) {
        expect(seen.get(p.href), p.href).toBeUndefined()
        seen.set(p.href, s.id)
      }
  })
  it('fișele de detaliu aparțin secțiunii părinte', () => {
    expect(sectionOf('/localitati/1017')?.id).toBe('bani')
    expect(currentPage('/localitati/1017', sectionOf('/localitati/1017') ?? NAV[0]!)?.href).toBe(
      '/localitati',
    )
    expect(sectionOf('/firme/123')?.id).toBe('control')
    expect(sectionOf('/institutii/20715107')?.id).toBe('control')
    expect(sectionOf('/deputati/1')?.id).toBe('politica')
  })
  it('pagina de pornire nu e într-o secțiune', () => {
    expect(sectionOf('/')).toBeUndefined()
  })
})
