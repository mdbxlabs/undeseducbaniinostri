import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'

const cell = z.tuple([
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .nullable(),
  z.string().nullable(),
])
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-datorie'),
  url: z.url(),
  sha256: z.string(),
  fetchedAt: z.string(),
  years: z.array(z.number().int()).min(1),
  series: z.record(
    z.string(),
    z.record(z.string(), z.record(z.string(), z.record(z.string(), cell))),
  ),
})
export type DebtData = z.infer<typeof snapshotSchema> & { verified: boolean }

export async function loadDebt(): Promise<DebtData> {
  const snap = snapshotSchema.parse((await import('../data/datorie.json')).default)
  return { ...snap, verified: isSourceActive('eurostat-datorie') }
}

export const getDebt = createServerFn({ method: 'GET' }).handler(() => loadDebt())

export const debtQuery = queryOptions({ queryKey: ['debt'], queryFn: () => getDebt() })

/** Valoarea exactă (text) sau null; null înseamnă lipsă, nu zero. */
export function value(d: DebtData, geo: string, item: string, unit: string, year: number) {
  return d.series[geo]?.[item]?.[unit]?.[String(year)]?.[0] ?? null
}
