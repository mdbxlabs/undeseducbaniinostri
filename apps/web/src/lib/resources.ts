import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)
const row = z.record(z.string(), decimal)
const byYear = z.record(z.string(), row)
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-resurse'),
  fetchedAt: z.string(),
  energie: z.object({ gaz: byYear, titei: byYear, curent: byYear }),
  mix: byYear,
  lemn: byYear,
  comert: z.object({ lemn_brut: byYear, cherestea: byYear, mobila: byYear, aur: byYear }),
})
export type Resources = z.infer<typeof snapshotSchema>

const read = snapshot('resurse.json', (raw) => snapshotSchema.parse(raw))

export async function loadResources() {
  const data = await read()
  return { data, verified: isSourceActive('eurostat-resurse') }
}

export const getResources = createServerFn({ method: 'GET' }).handler(() => loadResources())
export const resourcesQuery = queryOptions({
  queryKey: ['resources'],
  queryFn: () => getResources(),
})

/** Ultimul an prezent și rândul lui. */
export function latest(series: Record<string, Record<string, string>>) {
  const year = Object.keys(series).sort().at(-1)
  return year ? { year, row: series[year] as Record<string, string> } : null
}

/** Sursele curentului, fără total, de la cea mai mare; ponderea se calculează din total. */
export function mixShares(row: Record<string, string>) {
  const total = Number(row.total)
  if (!(total > 0)) return []
  return Object.entries(row)
    .filter(([k]) => k !== 'total')
    .map(([id, v]) => ({ id, pct: (Number(v) / total) * 100 }))
    .sort((a, b) => b.pct - a.pct)
}
