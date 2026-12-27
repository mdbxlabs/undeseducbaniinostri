import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const series = z.record(z.string(), z.record(z.string(), z.string().regex(/^\d+\.\d+$/)))
const snapshotSchema = z.object({
  sourceId: z.literal('ue-justitie'),
  url: z.url(),
  fetchedAt: z.string(),
  indicators: z.object({
    durata: series,
    durata_civil: series,
    durata_contencios: series,
    solutionare: series,
    restante: series,
    judecatori: series,
  }),
})
export type Justice = z.infer<typeof snapshotSchema>
export type JusticeKey = keyof Justice['indicators']

const read = snapshot('justitie.json', (raw) => snapshotSchema.parse(raw))

export async function loadJustice() {
  const data = await read()
  return { data, verified: isSourceActive('ue-justitie') }
}

export const getJustice = createServerFn({ method: 'GET' }).handler(() => loadJustice())
export const justiceQuery = queryOptions({ queryKey: ['justice'], queryFn: () => getJustice() })

/** Anul cel mai nou cu valoare pentru România și toate țările care au date în acel an. */
export function compareLatest(countries: Record<string, Record<string, string>>) {
  const ro = countries.RO ?? {}
  const year = Object.keys(ro).sort().at(-1)
  if (!year) return null
  const rows = Object.entries(countries)
    .flatMap(([geo, years]) => (years[year] ? [{ geo, value: Number(years[year]) }] : []))
    .sort((a, b) => b.value - a.value)
  return { year, value: Number(ro[year]), rows, history: Object.entries(ro).sort().reverse() }
}
