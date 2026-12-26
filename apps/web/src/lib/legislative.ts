import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { partiesOf } from './party-label'
import { isSourceActive } from './preview'
import { fold } from './text'

/** Fișele inițiativelor legislative de la Senat, așa cum le arată senat.ro. */
const vote = z.object({
  date: z.iso.date(),
  chamber: z.string(),
  for: z.number().int(),
  against: z.number().int(),
  abstain: z.number().int(),
})
const bill = z.object({
  id: z.string().regex(/^L\d+\/\d{4}$/),
  cdep: z.string().nullable(),
  title: z.string(),
  kind: z.string(),
  initiator: z.enum(['guvern', 'parlamentari', 'cetateni', 'altul']),
  initiators: z.string(),
  firstChamber: z.string(),
  urgent: z.boolean().nullable(),
  character: z.string().nullable(),
  stage: z.string(),
  registered: z.iso.date().nullable(),
  law: z.object({ number: z.number().int(), date: z.iso.date() }).nullable(),
  ordinance: z
    .object({ emergency: z.boolean(), number: z.number().int(), year: z.number().int() })
    .nullable(),
  votes: z.array(vote),
  events: z.number().int(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('senat-legis'),
  url: z.string(),
  fetchedAt: z.string(),
  years: z.array(z.number().int()),
  bills: z.array(bill),
})
export type Bill = z.infer<typeof bill>

export const OUTCOMES = ['lege', 'oprita', 'in_curs'] as const
export type Outcome = (typeof OUTCOMES)[number]

/** Grupa stadiului, după textul din fișă; regula e aceeași cu cea din ETL. */
export function outcome(b: Pick<Bill, 'law' | 'stage'>): Outcome {
  if (b.law) return 'lege'
  if (/respins|retras|clasat|arhivat/i.test(b.stage)) return 'oprita'
  return 'in_curs'
}

const DAY = 86_400_000
/** Zile de la înregistrarea la Senat până la data legii; doar unde fișa le dă pe amândouă. */
export function daysToLaw(b: Pick<Bill, 'registered' | 'law'>): number | null {
  if (!b.registered || !b.law) return null
  return Math.round((Date.parse(b.law.date) - Date.parse(b.registered)) / DAY)
}

/** Mediana, rotunjită în sus la o zi întreagă; null pentru listă goală. */
export function medianDays(values: number[]): number | null {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b)
  const mid = Math.floor(v.length / 2)
  return v.length % 2
    ? (v[mid] as number)
    : Math.ceil(((v[mid - 1] as number) + (v[mid] as number)) / 2)
}

type Loaded = { bills: Bill[]; years: string[]; text: string[]; fetchedAt: string }
let cache: Promise<Loaded> | undefined
function load(): Promise<Loaded> {
  cache ??= import('../data/senat-legi.json').then(({ default: raw }) => {
    const snap = snapshotSchema.parse(raw)
    return {
      bills: snap.bills,
      years: [...new Set(snap.bills.map((b) => b.id.split('/')[1] as string))].sort(),
      text: snap.bills.map((b) => fold(`${b.id} ${b.title} ${b.initiators} ${b.cdep ?? ''}`)),
      fetchedAt: snap.fetchedAt,
    }
  })
  return cache
}

/** Toate fișele (pe server), pentru alte pagini care le agregă. */
export async function getLegislativeBills() {
  const l = await load()
  return { bills: l.bills, years: l.years }
}

/** Inițiativele care se potrivesc textului (număr, titlu, inițiatori), cele mai noi întâi. */
export async function findBills(q: string, limit: number, preview = false) {
  if (!isSourceActive('senat-legis') && !preview) return []
  const l = await load()
  const tokens = fold(q).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const out: { id: string; title: string; registered: string | null }[] = []
  for (let i = 0; i < l.bills.length; i++) {
    if (!tokens.every((t) => (l.text[i] as string).includes(t))) continue
    const b = l.bills[i] as Bill
    out.push({ id: b.id, title: b.title, registered: b.registered })
  }
  const exact = q.trim().toUpperCase()
  return out
    .sort(
      (a, b) =>
        Number(b.id === exact) - Number(a.id === exact) ||
        (b.registered ?? '').localeCompare(a.registered ?? ''),
    )
    .slice(0, limit)
}

const asText = (v: unknown) => (typeof v === 'number' ? String(v) : v)
export const LEG_PAGE = 30
export const legislativeInput = z.object({
  an: z.preprocess(asText, z.string().regex(/^\d{4}$/)).optional(),
  initiator: z.enum(['guvern', 'parlamentari', 'cetateni', 'altul']).optional(),
  rezultat: z.enum(OUTCOMES).optional(),
  q: z.preprocess(asText, z.string().max(80)).optional(),
  partid: z.string().max(60).optional(),
  pagina: z.number().int().min(1).max(100).optional(),
})
export type LegislativeInput = z.infer<typeof legislativeInput>

export const getLegislative = createServerFn({ method: 'GET' })
  .validator(legislativeInput)
  .handler(async ({ data }) => {
    const l = await load()
    const year = data.an && l.years.includes(data.an) ? data.an : (l.years.at(-1) as string)
    const idx = l.bills.map((_b, i) => i).filter((i) => l.bills[i]?.id.endsWith(`/${year}`))
    const inYear = idx.map((i) => l.bills[i] as Bill)

    const count = (f: (b: Bill) => boolean) => inYear.filter(f).length
    const laws = inYear.filter((b) => b.law)
    const summary = {
      total: inYear.length,
      government: count((b) => b.initiator === 'guvern'),
      parliament: count((b) => b.initiator === 'parlamentari'),
      citizens: count((b) => b.initiator === 'cetateni'),
      urgent: count((b) => b.urgent === true),
      laws: laws.length,
      lawsFromGovernment: laws.filter((b) => b.initiator === 'guvern').length,
      lawsFromParliament: laws.filter((b) => b.initiator === 'parlamentari').length,
      lawsApprovingOrdinances: laws.filter((b) => b.ordinance !== null).length,
      medianDaysToLaw: medianDays(laws.map(daysToLaw).filter((d): d is number => d !== null)),
      stopped: count((b) => outcome(b) === 'oprita'),
      ongoing: count((b) => outcome(b) === 'in_curs'),
    }

    // O propunere semnată de mai multe partide se numără la fiecare dintre ele.
    const parties = new Map<string, { proposed: number; laws: number }>()
    for (const b of inYear) {
      if (b.initiator !== 'parlamentari') continue
      for (const name of new Set(partiesOf(b.initiators))) {
        const p = parties.get(name) ?? { proposed: 0, laws: 0 }
        p.proposed += 1
        if (b.law) p.laws += 1
        parties.set(name, p)
      }
    }
    const byParty = [...parties]
      .map(([name, p]) => ({ name, ...p }))
      .sort((a, b) => b.proposed - a.proposed || a.name.localeCompare(b.name, 'ro'))

    const tokens = fold(data.q ?? '')
      .split(' ')
      .filter(Boolean)
    const rows = idx
      .filter((i) => {
        const b = l.bills[i] as Bill
        if (data.initiator && b.initiator !== data.initiator) return false
        if (data.rezultat && outcome(b) !== data.rezultat) return false
        if (data.partid && !partiesOf(b.initiators).includes(data.partid)) return false
        return tokens.every((t) => l.text[i]?.includes(t))
      })
      .map((i) => l.bills[i] as Bill)
    const page = data.pagina ?? 1
    return {
      year,
      years: l.years,
      summary,
      byParty,
      total: rows.length,
      page,
      rows: rows.slice((page - 1) * LEG_PAGE, page * LEG_PAGE).map((b) => ({
        ...b,
        outcome: outcome(b),
      })),
      fetchedAt: l.fetchedAt,
      verified: isSourceActive('senat-legis'),
    }
  })

export const legislativeQuery = (input: LegislativeInput) =>
  queryOptions({
    queryKey: ['legislative', input],
    queryFn: () => getLegislative({ data: input }),
    placeholderData: (prev) => prev,
  })
