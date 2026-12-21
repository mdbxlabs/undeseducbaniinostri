import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'

const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-indicatori'),
  dataset: z.literal('tran_r_net'),
  url: z.string(),
  fetchedAt: z.string(),
  unit: z.literal('km'),
  years: z.array(z.number().int()),
  series: z.record(
    z.string(),
    z.record(
      z.string(),
      z.tuple([
        z
          .string()
          .regex(/^\d+(\.\d+)?$/)
          .nullable(),
        z.string().nullable(),
      ]),
    ),
  ),
})
export type RoadRegions = z.infer<typeof snapshotSchema>

const files = import.meta.glob('../data/drumuri-regiuni.json', { import: 'default' })

export async function loadRoadRegions(): Promise<RoadRegions | null> {
  const load = files['../data/drumuri-regiuni.json']
  return load ? snapshotSchema.parse(await load()) : null
}

export const getRoadRegions = createServerFn({ method: 'GET' }).handler(() => loadRoadRegions())
export const roadRegionsQuery = queryOptions({
  queryKey: ['road-regions'],
  queryFn: () => getRoadRegions(),
})

export const REGIONS = ['RO11', 'RO12', 'RO21', 'RO22', 'RO31', 'RO32', 'RO41', 'RO42'] as const

/** Cel mai recent an în care toate regiunile au valoare (altfel harta ar amesteca ani). */
export function completeYear(d: RoadRegions): number | null {
  for (const y of [...d.years].reverse()) {
    if (REGIONS.every((r) => d.series[r]?.[String(y)]?.[0] != null)) return y
  }
  return null
}

export function kmAt(d: RoadRegions, geo: string, year: number): string | null {
  return d.series[geo]?.[String(year)]?.[0] ?? null
}
