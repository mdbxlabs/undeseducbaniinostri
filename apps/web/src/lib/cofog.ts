import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

export const DIVISIONS = [
  'GF01',
  'GF02',
  'GF03',
  'GF04',
  'GF05',
  'GF06',
  'GF07',
  'GF08',
  'GF09',
  'GF10',
] as const
export type Division = (typeof DIVISIONS)[number]
export type Unit = 'PC_GDP' | 'PC_TOT' | 'MIO_NAC'

const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)

const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-cofog'),
  fetchedAt: z.string(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  url: z.url(),
  license: z.string(),
  signals: z.array(z.string()),
  columns: z.tuple([
    z.literal('geo'),
    z.literal('year'),
    z.literal('cofog'),
    z.literal('unit'),
    z.literal('value'),
    z.literal('flag'),
  ]),
  rows: z.array(
    z.tuple([
      z.string(),
      z.number().int(),
      z.string(),
      z.enum(['PC_GDP', 'PC_TOT', 'MIO_NAC']),
      decimal.nullable(),
      z.string().nullable(),
    ]),
  ),
})

/** Valoare: text zecimal exact sau null (lipsă, nu zero). */
export type Cell = { value: string | null; flag: string | null }
type Index = Record<string, Record<number, Record<string, Partial<Record<Unit, Cell>>>>>

export type CofogData = {
  meta: { fetchedAt: string; sha256: string; url: string; license: string; signals: string[] }
  verified: boolean
  geos: string[]
  years: number[]
  index: Index
}

export async function loadCofog(): Promise<CofogData> {
  const raw = (await import('../data/cofog.json')).default
  const snap = snapshotSchema.parse(raw)
  const index: Index = {}
  const years = new Set<number>()
  for (const [geo, year, code, unit, value, flag] of snap.rows) {
    index[geo] ??= {}
    index[geo][year] ??= {}
    index[geo][year][code] ??= {}
    index[geo][year][code][unit] = { value, flag }
    if (geo === 'RO' && value !== null) years.add(year)
  }
  const source = sources.find((s) => s.id === 'eurostat-cofog')
  return {
    meta: {
      fetchedAt: snap.fetchedAt,
      sha256: snap.sha256,
      url: snap.url,
      license: snap.license,
      signals: snap.signals,
    },
    verified: source?.status === 'activ' && source.verifiedAt !== null,
    geos: Object.keys(index),
    years: [...years].sort((a, b) => a - b),
    index,
  }
}

export const getCofog = createServerFn({ method: 'GET' }).handler(() => loadCofog())

export const cofogQuery = queryOptions({ queryKey: ['cofog'], queryFn: () => getCofog() })

export function cell(
  data: CofogData,
  geo: string,
  year: number,
  code: string,
  unit: Unit,
): string | null {
  return data.index[geo]?.[year]?.[code]?.[unit]?.value ?? null
}
