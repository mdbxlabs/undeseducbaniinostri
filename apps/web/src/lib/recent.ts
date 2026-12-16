import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

const cell = z.tuple([
  z
    .string()
    .regex(/^-?\d+(\.\d+)?$/)
    .nullable(),
  z.string().nullable(),
])
const serie = z.object({
  id: z.string(),
  dataset: z.string(),
  freq: z.enum(['lunar', 'trimestrial']),
  unit: z.string(),
  url: z.url(),
  fetchedAt: z.string(),
  updated: z.string().nullable(),
  periods: z.array(z.string()).min(1),
  lastPeriod: z.string(),
  series: z.record(z.string(), z.record(z.string(), cell)),
})
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-recente'),
  series: z.array(serie),
})

export type RecentSeries = z.infer<typeof serie>
export type RecentData = { series: RecentSeries[]; verified: boolean }

export async function loadRecent(): Promise<RecentData> {
  const snap = snapshotSchema.parse((await import('../data/recente.json')).default)
  const s = sources.find((x) => x.id === 'eurostat-recente')
  return { series: snap.series, verified: s?.status === 'activ' && s.verifiedAt !== null }
}

export const getRecent = createServerFn({ method: 'GET' }).handler(() => loadRecent())
export const recentQuery = queryOptions({ queryKey: ['recent'], queryFn: () => getRecent() })

export const recentValue = (s: RecentSeries, geo: string, period: string): string | null =>
  s.series[geo]?.[period]?.[0] ?? null

/** „2026-Q3” → „T3 2026”, „2026-10” → „10.2026”: etichete scurte pentru axă și tabel. */
export function periodLabel(p: string): string {
  const q = /^(\d{4})-Q(\d)$/.exec(p)
  if (q) return `T${q[2]} ${q[1]}`
  const mth = /^(\d{4})-(\d{2})$/.exec(p)
  return mth ? `${mth[2]}.${mth[1]}` : p
}

/** Câte luni (sau trimestre) separă ultima perioadă de o perioadă de referință, ca întreg. */
export function monthsBetween(last: string, ref: string): number {
  const toMonths = (p: string) => {
    const q = /^(\d{4})-Q(\d)$/.exec(p)
    if (q) return Number(q[1]) * 12 + Number(q[2]) * 3
    const mm = /^(\d{4})-(\d{2})$/.exec(p)
    return mm ? Number(mm[1]) * 12 + Number(mm[2]) : 0
  }
  return toMonths(ref) - toMonths(last)
}
