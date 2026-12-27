import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { optionalSnapshot } from './snapshot'

const series = z.record(z.string(), z.record(z.string(), z.string().regex(/^-?\d+(\.\d+)?$/)))
const base = { url: z.url(), fetchedAt: z.string() }

const firmsSchema = z.object({
  sourceId: z.literal('eurostat-datorii-contingente'),
  ...base,
  series: z.object({
    garantii_pib: series,
    garantii_lei: series,
    datorii_pib: series,
    datorii_lei: series,
    pierdere_pib: series,
  }),
})
const pupilsSchema = z.object({
  sourceId: z.literal('eurostat-elevi'),
  ...base,
  series: z.object({ primar: series, gimnaziu: series, liceu: series, superior: series }),
})

const readFirms = optionalSnapshot('datorii-firme.json', (raw) => firmsSchema.parse(raw))
const readPupils = optionalSnapshot('elevi.json', (raw) => pupilsSchema.parse(raw))

export async function loadStateFirms() {
  const data = await readFirms()
  return data ? { data, verified: isSourceActive('eurostat-datorii-contingente') } : null
}
export async function loadPupilSpending() {
  const data = await readPupils()
  return data ? { data, verified: isSourceActive('eurostat-elevi') } : null
}

const getStateFirms = createServerFn({ method: 'GET' }).handler(() => loadStateFirms())
const getPupilSpending = createServerFn({ method: 'GET' }).handler(() => loadPupilSpending())
export const stateFirmsQuery = queryOptions({
  queryKey: ['state-firms'],
  queryFn: () => getStateFirms(),
})
export const pupilSpendingQuery = queryOptions({
  queryKey: ['pupil-spending'],
  queryFn: () => getPupilSpending(),
})

/** Ultimul an cu valoare pentru România într-o serie. */
export function latestRo(s: Record<string, Record<string, string>>) {
  const year = Object.keys(s.RO ?? {})
    .sort()
    .at(-1)
  return year ? { year, value: (s.RO as Record<string, string>)[year] as string } : null
}
