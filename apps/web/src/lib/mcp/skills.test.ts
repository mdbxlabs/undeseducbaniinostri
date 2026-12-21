import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { canExport, DATASETS } from './datasets'

const DIR = new URL('../../../../../skills/', import.meta.url).pathname
const skills = readdirSync(DIR, { withFileTypes: true })
  .filter((d) => d.isDirectory() && d.name !== 'evals')
  .map((d) => {
    const text = readFileSync(join(DIR, d.name, 'SKILL.md'), 'utf-8')
    const head = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? ''
    const field = (k: string) => head.match(new RegExp(`^${k}: (.+)$`, 'm'))?.[1]?.trim()
    return { dir: d.name, text, name: field('name'), description: field('description') }
  })
const served = new Set(DATASETS.filter((d) => canExport(d.sourceId)).map((d) => d.name))
const known = new Set(DATASETS.map((d) => d.name))

describe('competențele (Agent Skills)', () => {
  it('există cel puțin competența principală', () => {
    expect(skills.map((s) => s.dir)).toContain('romania-civic-intelligence')
  })

  it.each(skills)('$dir: antet valid', (s) => {
    expect(s.name).toBe(s.dir)
    expect(s.name).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/)
    expect(s.name?.length).toBeLessThanOrEqual(64)
    expect(s.description?.length ?? 0).toBeGreaterThan(20)
    expect(s.description?.length ?? 0).toBeLessThanOrEqual(1024)
  })

  it.each(skills)('$dir: citează doar seturi servite de MCP', (s) => {
    const cited = [...s.text.matchAll(/`([a-z_]+)`/g)]
      .map((m) => m[1] as string)
      .filter((x) => known.has(x))
    for (const c of cited) expect(served.has(c), `${c} nu este servit`).toBe(true)
  })

  it('cazurile de evaluare trimit la competențe și seturi existente', () => {
    const { cases } = JSON.parse(readFileSync(join(DIR, 'evals/intrebari.json'), 'utf-8')) as {
      cases: { id: string; skill: string; datasets: string[] }[]
    }
    const names = new Set(skills.map((s) => s.name))
    for (const c of cases) {
      expect(names.has(c.skill), c.id).toBe(true)
      for (const d of c.datasets) expect(served.has(d), `${c.id}: ${d}`).toBe(true)
    }
  })
})
