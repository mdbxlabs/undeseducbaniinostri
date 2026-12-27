// Contractul instantaneelor: fiecare set de date publicat trebuie să treacă schema (zod)
// și să aibă rânduri. Rulează în CI și înainte de publicarea automată a unui instantaneu nou.
import { describe, expect, it } from 'vitest'
import { DATASETS } from './mcp/datasets'

describe('instantaneele de date respectă schema', () => {
  for (const d of DATASETS) {
    it(d.name, async () => {
      const rows = await d.rows()
      expect(rows.length).toBeGreaterThan(0)
    }, 60_000)
  }
})

describe('încărcătoarele paginilor acceptă instantaneele', () => {
  const loaders: [string, () => Promise<unknown>][] = [
    ['recente', async () => (await import('./recent')).loadRecent()],
    ['datorie', async () => (await import('./debt')).loadDebt()],
    ['fonduri', async () => (await import('./funds')).loadFunds()],
    ['indicatori', async () => (await import('./indicators')).loadIndicators()],
    ['posturi', async () => (await import('./posts')).loadPosts()],
    ['examene', async () => (await import('./exams')).loadExams()],
    ['justitie', async () => (await import('./justice')).loadJustice()],
    ['resurse', async () => (await import('./resources')).loadResources()],
    ['trai', async () => (await import('./living')).loadLiving()],
    ['cofog', async () => (await import('./cofog')).loadCofog()],
    ['datorii-firme', async () => (await import('./extras')).loadStateFirms()],
    ['elevi', async () => (await import('./extras')).loadPupilSpending()],
    ['sicap', async () => (await import('./sicap')).loadSicap()],
    ['achizitii-directe', async () => (await import('./direct')).loadDirect()],
    ['cdep', async () => (await import('./cdep')).loadCdep()],
    ['cdep-voturi', async () => (await import('./cdep-voturi')).loadVoturi()],
  ]
  for (const [name, load] of loaders) {
    it(name, async () => {
      await expect(load()).resolves.toBeTruthy()
    })
  }
  it('alegeri', async () => {
    const raw = (await import('../data/alegeri.json')).default as { elections: unknown[] }
    expect(raw.elections.length).toBeGreaterThan(0)
  })
})
