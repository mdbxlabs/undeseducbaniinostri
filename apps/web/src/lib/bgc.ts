import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)

const snapshotSchema = z.object({
  sourceId: z.literal('mf-executie-bgc'),
  unit: z.literal('milioane lei'),
  periods: z
    .array(
      z.object({
        end: z.iso.date(),
        gdp: decimal.nullable(),
        gdpYear: z.number().int().nullable(),
        url: z.url(),
        sha256: z.string().regex(/^[0-9a-f]{64}$/),
        fetchedAt: z.string(),
        lines: z.array(z.tuple([z.string(), z.string(), decimal.nullable(), decimal.nullable()])),
      }),
    )
    .min(1),
})

export type Period = z.infer<typeof snapshotSchema>['periods'][number]
export type BgcData = { periods: Period[]; verified: boolean }

export async function loadBgc(): Promise<BgcData> {
  const raw = (await import('../data/bgc.json')).default
  const snap = snapshotSchema.parse(raw)
  const source = sources.find((s) => s.id === 'mf-executie-bgc')
  return {
    periods: [...snap.periods].sort((a, b) => a.end.localeCompare(b.end)),
    verified: source?.status === 'activ' && source.verifiedAt !== null,
  }
}

export const getBgc = createServerFn({ method: 'GET' }).handler(() => loadBgc())

export const bgcQuery = queryOptions({ queryKey: ['bgc'], queryFn: () => getBgc() })

/** Rândul cu cheia exactă sau, dacă nu există, primul care începe cu prefixul dat. */
export function line(period: Period, keyOrPrefix: string) {
  const exact = period.lines.find((l) => l[0] === keyOrPrefix)
  const found = exact ?? period.lines.find((l) => l[0].startsWith(keyOrPrefix))
  return found ? { key: found[0], label: found[1], amount: found[2], pib: found[3] } : null
}

export function balance(period: Period) {
  const l = period.lines.find((x) => x[0].startsWith('sold.'))
  return l ? { amount: l[2], pib: l[3] } : null
}

/** Aceeași lună, cu un an înainte (date cumulate, deci comparabile). */
export function samePeriodYearBefore(periods: Period[], period: Period): Period | null {
  const target = `${Number(period.end.slice(0, 4)) - 1}${period.end.slice(4, 7)}`
  return periods.find((p) => p.end.slice(0, 7) === target) ?? null
}

/**
 * Ultima perioadă publicată (cumulat de la începutul anului): totalul cheltuielilor, variația
 * față de aceeași perioadă a anului trecut și cele mai mari `n` rânduri dintre cele cerute.
 * Fără total publicat nu se afișează nimic; un rând fără sumă nu devine zero.
 */
export function latestSpending(periods: Period[], keys: readonly string[], n: number) {
  const period = periods.at(-1)
  const total = period ? line(period, 'cheltuieli.cheltuieli_totale')?.amount : null
  if (!period || !total) return null
  const before = samePeriodYearBefore(periods, period)
  const prior = before ? line(before, 'cheltuieli.cheltuieli_totale')?.amount : null
  return {
    end: period.end,
    total,
    change: prior ? (Number(total) / Number(prior) - 1) * 100 : null,
    top: keys
      .flatMap((key) => {
        const amount = line(period, key)?.amount
        return amount
          ? [{ key, amount, share: ((Number(amount) / Number(total)) * 100).toFixed(1) }]
          : []
      })
      .sort((a, b) => Number(b.amount) - Number(a.amount))
      .slice(0, n),
  }
}
