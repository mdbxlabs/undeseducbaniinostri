import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

export const THEMES = [
  'saracie',
  'sanatate',
  'educatie',
  'pensii',
  'economie',
  'mobilitate',
] as const
export type Theme = (typeof THEMES)[number]

const cell = z.tuple([
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .nullable(),
  z.string().nullable(),
])
const indicator = z.object({
  id: z.string(),
  theme: z.enum(THEMES),
  dataset: z.string(),
  unit: z.string(),
  url: z.url(),
  sha256: z.string(),
  fetchedAt: z.string(),
  years: z.array(z.number().int()).min(1),
  series: z.record(z.string(), z.record(z.string(), cell)),
})
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-indicatori'),
  indicators: z.array(indicator).min(1),
})

export type Indicator = z.infer<typeof indicator>
export type IndicatorData = { indicators: Indicator[]; verified: boolean }

export async function loadIndicators(): Promise<IndicatorData> {
  const snap = snapshotSchema.parse((await import('../data/indicatori.json')).default)
  const s = sources.find((x) => x.id === 'eurostat-indicatori')
  return { indicators: snap.indicators, verified: s?.status === 'activ' && s.verifiedAt !== null }
}

export const getIndicators = createServerFn({ method: 'GET' }).handler(() => loadIndicators())
export const indicatorsQuery = queryOptions({
  queryKey: ['indicators'],
  queryFn: () => getIndicators(),
})

/** Doar indicatorii unei teme: o pagină tematică nu are nevoie de seriile celorlalte. */
export async function loadThemeIndicators(theme: Theme): Promise<IndicatorData> {
  const d = await loadIndicators()
  return { ...d, indicators: d.indicators.filter((i) => i.theme === theme) }
}

/** Panoramica: primul indicator al fiecărei teme (titlurile întrebărilor), nu seriile tuturor. */
export async function loadThemeHeads(): Promise<IndicatorData> {
  const d = await loadIndicators()
  return {
    ...d,
    indicators: THEMES.flatMap((t) => {
      const first = d.indicators.find((i) => i.theme === t)
      return first ? [first] : []
    }),
  }
}

export const getThemeHeads = createServerFn({ method: 'GET' }).handler(() => loadThemeHeads())
export const themeHeadsQuery = queryOptions({
  queryKey: ['indicators', 'heads'],
  queryFn: () => getThemeHeads(),
})

export const getThemeIndicators = createServerFn({ method: 'GET' })
  .validator(z.enum(THEMES))
  .handler(({ data }) => loadThemeIndicators(data))
export const themeIndicatorsQuery = (theme: Theme) =>
  queryOptions({
    queryKey: ['indicators', theme],
    queryFn: () => getThemeIndicators({ data: theme }),
  })

/** Valoarea exactă (text) sau null; null înseamnă lipsă, nu zero. */
export function indicatorValue(i: Indicator, geo: string, year: number): string | null {
  return i.series[geo]?.[String(year)]?.[0] ?? null
}

/** Ultimul an în care România are valoare. */
export function latestYear(i: Indicator): number | null {
  const ys = Object.entries(i.series.RO ?? {})
    .filter(([, c]) => c[0] !== null)
    .map(([y]) => Number(y))
  return ys.length ? Math.max(...ys) : null
}
