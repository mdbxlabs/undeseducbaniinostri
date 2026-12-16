import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

const money = z
  .string()
  .regex(/^\d+(\.\d+)?$/)
  .nullable()
const yearInfo = z.object({
  status: z.enum(['ok', 'lipsa', 'eroare']),
  url: z.string().optional(),
  sha256: z.string().nullable().optional(),
  fetchedAt: z.string().optional(),
  kept: z.number().optional(),
  error: z.string().nullable().optional(),
})
const row = z.tuple([
  z.string(), // notice
  z.number().int(), // year
  z.string().nullable(), // date
  z.string().nullable(), // lot
  z.string(), // title
  z.string(), // cpv
  z.enum(['lucrari', 'servicii']), // category
  z.enum(['autostrada', 'drum-expres']).nullable(), // kind
  z.number().int().nullable(), // winner index
  money, // valueEur
  z.number().int().nullable(), // offers
  z.boolean(), // framework
  z.string().nullable(), // url
])
const snapshotSchema = z.object({
  sourceId: z.literal('ted-csv'),
  url: z.string(),
  fetchedAt: z.string().nullable(),
  currency: z.literal('EUR'),
  years: z.record(z.string(), yearInfo),
  winners: z.array(z.tuple([z.string().nullable(), z.string().nullable()])),
  columns: z.array(z.string()),
  rows: z.array(row),
})

export type Award = {
  notice: string
  year: number
  date: string | null
  lot: string | null
  title: string
  cpv: string
  category: 'lucrari' | 'servicii'
  kind: 'autostrada' | 'drum-expres' | null
  winner: string | null
  winnerId: string | null
  valueEur: string | null
  offers: number | null
  framework: boolean
  url: string | null
}
export type RoadsData = {
  fetchedAt: string | null
  years: z.infer<typeof snapshotSchema>['years']
  awards: Award[]
  verified: boolean
}

// Instantaneul ajunge pe main abia după aprobare: până atunci pagina spune că lipsește.
const files = import.meta.glob('../data/drumuri-ted.json', { import: 'default' })

export async function loadRoads(): Promise<RoadsData | null> {
  const load = files['../data/drumuri-ted.json']
  if (!load) return null
  const snap = snapshotSchema.parse(await load())
  const s = sources.find((x) => x.id === 'ted-csv')
  return {
    fetchedAt: snap.fetchedAt,
    years: snap.years,
    verified: s?.status === 'activ' && s.verifiedAt !== null,
    awards: snap.rows.map((r) => {
      const w = r[8] === null ? undefined : snap.winners[r[8]]
      return {
        notice: r[0],
        year: r[1],
        date: r[2],
        lot: r[3],
        title: r[4],
        cpv: r[5],
        category: r[6],
        kind: r[7],
        winner: w?.[1] ?? null,
        winnerId: w?.[0] ?? null,
        valueEur: r[9],
        offers: r[10],
        framework: r[11],
        url: r[12],
      }
    }),
  }
}

export const getRoads = createServerFn({ method: 'GET' }).handler(() => loadRoads())
export const roadsQuery = queryOptions({ queryKey: ['roads'], queryFn: () => getRoads() })

/** Euro întregi, fără virgulă mobilă. */
export const euros = (v: string) => BigInt(v.split('.')[0] as string)

export type YearSum = {
  year: number
  motorway: bigint
  other: bigint
  count: number
  missingValue: number
  singleOffer: number
  withOffers: number
  framework: number
}

/**
 * Pe an: valoarea atribuită (euro întregi) cu marcaj de autostradă sau drum expres și restul.
 * Acordurile-cadru NU intră în sume: valoarea lor e un plafon, nu un contract. Valorile lipsă
 * nu intră în sume și se numără separat.
 */
export function byYear(awards: readonly Award[]): YearSum[] {
  const m = new Map<number, YearSum>()
  for (const a of awards) {
    const s = m.get(a.year) ?? {
      year: a.year,
      motorway: 0n,
      other: 0n,
      count: 0,
      missingValue: 0,
      singleOffer: 0,
      withOffers: 0,
      framework: 0,
    }
    s.count++
    if (a.offers !== null) {
      s.withOffers++
      if (a.offers === 1) s.singleOffer++
    }
    if (a.framework) s.framework++
    else if (a.valueEur === null) s.missingValue++
    else if (a.kind) s.motorway += euros(a.valueEur)
    else s.other += euros(a.valueEur)
    m.set(a.year, s)
  }
  return [...m.values()].sort((x, y) => x.year - y.year)
}

/** Cei mai mari câștigători după valoarea atribuită (fără acorduri-cadru și valori lipsă). */
export function topWinners(awards: readonly Award[], n: number) {
  const m = new Map<string, { name: string; total: bigint; count: number }>()
  for (const a of awards) {
    if (a.framework || a.valueEur === null || !a.winner) continue
    const key = a.winnerId ?? a.winner.toUpperCase()
    const e = m.get(key) ?? { name: a.winner, total: 0n, count: 0 }
    e.total += euros(a.valueEur)
    e.count++
    m.set(key, e)
  }
  return [...m.values()]
    .sort((x, y) => (y.total > x.total ? 1 : y.total < x.total ? -1 : 0))
    .slice(0, n)
}

/** Numele câștigătorului: asocierile vin legate cu „---” în sursă. */
export function winnerLabel(name: string | null): string | null {
  if (!name) return null
  return name
    .split(/-{3,}/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' + ')
}
