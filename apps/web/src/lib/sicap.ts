import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'
import { toBani } from './money'

/**
 * Contractele atribuite prin SEAP (setul ADR de pe data.gov.ro), agregate de ETL-ul `sicap`.
 * Trei măsuri care nu se adună: `contract` (fără acord-cadru), `subsecvent` (comenzi în baza unui
 * acord-cadru) și `acord-cadru` (plafonul acordului, nu o cheltuială). Valorile peste pragul de
 * improbabilitate stau separat, în `implausible`, în afara totalurilor.
 */
const money = z.string().regex(/^\d+(\.\d{1,2})?$/)
const sum = z.object({ contracte: z.number().int(), valoare: money, faraValoare: z.number().int() })
export const MASURI = ['contract', 'subsecvent', 'acord-cadru'] as const
export type Masura = (typeof MASURI)[number]
const grup = z.object({ contract: sum, subsecvent: sum, 'acord-cadru': sum })
const party = grup.extend({ cui: z.string(), nume: z.string() })
const big = z.object({
  autoritate: z.string(),
  numeAutoritate: z.string(),
  masura: z.enum(MASURI),
  data: z.iso.date(),
  anunt: z.string(),
  cpv: z.string(),
  valoare: money,
})

export const snapshotSchema = z.object({
  sourceId: z.literal('anap-sicap'),
  url: z.url(),
  fetchedAt: z.string(),
  measure: z.string(),
  since: z.iso.date(),
  files: z.array(
    z.object({
      an: z.number().int(),
      trimestru: z.number().int(),
      url: z.string(),
      rows: z.number(),
    }),
  ),
  missingFiles: z.array(z.object({ an: z.number().int(), trimestru: z.number().int() })),
  truncatedFiles: z.array(z.unknown()).default([]),
  rows: z.number().int(),
  repeatedRows: z.number().int(),
  contracts: z.number().int(),
  olderContracts: z.number().int(),
  quarters: z.record(
    z.string().regex(/^\d{4}-T[1-4]$/),
    z.partialRecord(z.enum(MASURI), z.array(sum.extend({ tip: z.string() }))),
  ),
  authorities: z.array(party),
  authorityCount: z.number().int(),
  winners: z.array(party.extend({ inAsociere: z.number().int() })),
  winnerCount: z.number().int(),
  implausibleThreshold: money.default('20000000000'),
  implausible: z.array(big).default([]),
  largest: z.array(
    big.omit({ masura: true }).extend({
      masura: z.enum(['contract', 'subsecvent']),
      castigatori: z.array(z.string()),
      tip: z.string(),
      procedura: z.string(),
    }),
  ),
})
export type SicapSnapshot = z.infer<typeof snapshotSchema>

export type Total = { contracte: number; valoare: string; faraValoare: number }

/** Suma exactă (bani întregi) a unor sume text; rezultatul e text în lei. */
export function addLei(values: string[]): string {
  const bani = values.reduce((acc, v) => acc + toBani(v), 0n)
  const lei = bani / 100n
  const rest = bani % 100n
  return rest === 0n ? lei.toString() : `${lei}.${rest.toString().padStart(2, '0')}`
}

/** Totalul unei măsuri într-un trimestru, peste tipurile de contract. */
export function quarterTotal(snap: SicapSnapshot, quarter: string, masura: Masura): Total {
  const rows = snap.quarters[quarter]?.[masura] ?? []
  return {
    contracte: rows.reduce((a, r) => a + r.contracte, 0),
    valoare: addLei(rows.map((r) => r.valoare)),
    faraValoare: rows.reduce((a, r) => a + r.faraValoare, 0),
  }
}

/** Totalul unei măsuri pe toată fereastra. */
export function windowTotal(snap: SicapSnapshot, masura: Masura): Total {
  const qs = Object.keys(snap.quarters).map((q) => quarterTotal(snap, q, masura))
  return {
    contracte: qs.reduce((a, q) => a + q.contracte, 0),
    valoare: addLei(qs.map((q) => q.valoare)),
    faraValoare: qs.reduce((a, q) => a + q.faraValoare, 0),
  }
}

const TOP = 25

/** Ce trimite serverul paginii: totalurile și primele rânduri, nu tot instantaneul (600 KB). */
export async function loadSicap() {
  const snap = snapshotSchema.parse((await import('../data/sicap.json')).default)
  const s = sources.find((x) => x.id === 'anap-sicap')
  const quarters = Object.keys(snap.quarters).sort()
  return {
    verified: s?.status === 'activ' && s.verifiedAt !== null,
    fetchedAt: snap.fetchedAt,
    since: snap.since,
    until: quarters.at(-1) ?? null,
    contracts: snap.contracts,
    olderContracts: snap.olderContracts,
    repeatedRows: snap.repeatedRows,
    files: snap.files.length,
    missingFiles: snap.missingFiles.length,
    authorityCount: snap.authorityCount,
    winnerCount: snap.winnerCount,
    totals: Object.fromEntries(MASURI.map((m) => [m, windowTotal(snap, m)])) as Record<
      Masura,
      Total
    >,
    quarters: quarters.map((q) => ({
      quarter: q,
      ...(Object.fromEntries(MASURI.map((m) => [m, quarterTotal(snap, q, m)])) as Record<
        Masura,
        Total
      >),
    })),
    authorities: snap.authorities.slice(0, TOP),
    winners: snap.winners.slice(0, TOP),
    largest: snap.largest.slice(0, TOP),
    implausibleThreshold: snap.implausibleThreshold,
    implausible: snap.implausible,
  }
}
export type SicapView = Awaited<ReturnType<typeof loadSicap>>

/** Ce s-a contractat efectiv: contracte plus contracte subsecvente (fără plafoanele acordurilor). */
export function committed(g: { contract: Total; subsecvent: Total }): string {
  return addLei([g.contract.valoare, g.subsecvent.valoare])
}

export const getSicap = createServerFn({ method: 'GET' }).handler(() => loadSicap())
export const sicapQuery = queryOptions({ queryKey: ['sicap'], queryFn: () => getSicap() })
