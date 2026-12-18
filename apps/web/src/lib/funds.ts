import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

const amount = z
  .string()
  .regex(/^-?\d+(\.\d+)?$/)
  .nullable()
const row = z.object({
  ms: z.string(),
  fund: z.enum(['ERDF', 'CF', 'ESF', 'YEI', 'EAFRD', 'EMFF', 'IPAE']),
  eu_amount: amount,
  total_amount: amount,
  total_eligible_expenditure: amount,
  referenceDate: z.string().nullable(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('ue-coeziune'),
  url: z.url(),
  fetchedAt: z.string(),
  currency: z.literal('EUR'),
  rows: z.array(row),
})
export type FundRow = z.infer<typeof row>
export type FundsData = z.infer<typeof snapshotSchema> & { verified: boolean }

export const FUND_ORDER = ['ERDF', 'CF', 'ESF', 'YEI', 'EAFRD', 'EMFF'] as const

export async function loadFunds(): Promise<FundsData> {
  const snap = snapshotSchema.parse((await import('../data/fonduri.json')).default)
  const s = sources.find((x) => x.id === 'ue-coeziune')
  return { ...snap, verified: s?.status === 'activ' && s.verifiedAt !== null }
}

export const getFunds = createServerFn({ method: 'GET' }).handler(() => loadFunds())
export const fundsQuery = queryOptions({ queryKey: ['funds'], queryFn: () => getFunds() })

/** Rândul unui stat pentru un fond, sau undefined dacă nu există. */
export function rowOf(d: FundsData, ms: string, fund: string): FundRow | undefined {
  return d.rows.find((r) => r.ms === ms && r.fund === fund)
}

const whole = (v: string) => BigInt(v.includes('.') ? (v.split('.')[0] as string) || '0' : v)

/**
 * Ponderea României în totalul UE pentru o sumă, ca text rotunjit la o zecimală (ex. „7.4”).
 * Calcul cu numere întregi (euro întregi), fără virgulă mobilă. Null dacă lipsește ceva.
 */
export function shareOfTotal(part: string | null, total: string | null): string | null {
  if (part === null || total === null) return null
  const t = whole(total)
  if (t <= 0n) return null
  const tenths = ((whole(part) * 10000n) / t + 5n) / 10n
  return `${tenths / 10n}.${tenths % 10n}`
}

/** Totalul tuturor statelor pentru un fond și o măsură; null dacă vreun stat nu are valoare. */
export function euTotal(
  d: FundsData,
  fund: string,
  key: 'eu_amount' | 'total_amount' | 'total_eligible_expenditure',
): string | null {
  const rows = d.rows.filter((r) => r.fund === fund)
  if (rows.length === 0 || rows.some((r) => r[key] === null)) return null
  return rows.reduce((acc, r) => acc + whole(r[key] as string), 0n).toString()
}
