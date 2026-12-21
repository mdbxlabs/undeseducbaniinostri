import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { compareDecimal, toBani } from './money'
import { isSourceActive } from './preview'
import { fold } from './text'

/**
 * Anunțurile de atribuire TED (România). Două măsuri care nu se adună:
 * - `value`: valoarea anunțului (BT-161), contractele atribuite prin anunț;
 * - `frameworkValue`: valoarea maximă a acordurilor-cadru (BT-118), un plafon, nu o plată.
 * Câștigătorii nu au sume: căutarea TED nu leagă loturile de câștigători.
 * La anunțurile cu acord-cadru, valoarea anunțului poate include plafonul; de aceea
 * „valoarea contractelor” adună BT-161 doar din anunțurile fără acord-cadru.
 */
const money = z.string().regex(/^\d+(\.\d{1,2})?$/)
const partySchema = z.tuple([
  z
    .string()
    .regex(/^\d{2,10}$/)
    .nullable(),
  z.string().nullable(),
])
export const snapshotSchema = z.object({
  sourceId: z.literal('ted-ro'),
  url: z.url(),
  query: z.string(),
  fetchedAt: z.string(),
  months: z.record(
    z.string(),
    z.object({ notices: z.number().int(), sha256: z.array(z.string()) }),
  ),
  missingMonths: z.array(z.string()),
  buyers: z.array(partySchema),
  winners: z.array(partySchema),
  // Descărcările din registru: fiecare anunț indică una (chitanța paginii din care vine).
  fetches: z
    .array(
      z.object({
        id: z.string(),
        url: z.string().optional(),
        fetchedAt: z.string().optional(),
        status: z.string().optional(),
        license: z.string().optional(),
      }),
    )
    .default([]),
  notices: z.array(
    z.tuple([
      z.string(),
      z.iso.date(),
      z.string(),
      z.string().nullable(),
      z.array(z.number().int()),
      z.array(z.number().int()),
      money.nullable(),
      z.string().nullable(),
      money.nullable(),
      z.string().nullable(),
      z.array(z.string()),
      // Indicele în `fetches`; lipsește în instantaneele mai vechi.
      z.number().int().nullable().optional(),
    ]),
  ),
})

type Snapshot = z.infer<typeof snapshotSchema>
type Row = Snapshot['notices'][number]
export type Party = { cui: string | null; name: string | null }
type RawParty = [string | null, string | null]
export type Sums = Record<string, string> // monedă → sumă exactă

type Loaded = {
  snap: Snapshot
  years: string[]
  buyerText: string[]
  winnerText: string[]
}

let cache: Promise<Loaded> | undefined
function load(): Promise<Loaded> {
  cache ??= import('../data/achizitii-ted.json').then(({ default: raw }) => {
    const snap = snapshotSchema.parse(raw)
    const text = ([cui, name]: RawParty) => fold(`${name ?? ''} ${cui ?? ''}`)
    return {
      snap,
      years: [...new Set(snap.notices.map((n) => n[1].slice(0, 4)))].sort(),
      buyerText: snap.buyers.map(text),
      winnerText: snap.winners.map(text),
    }
  })
  return cache
}

function fromBani(b: bigint): string {
  const neg = b < 0n
  const a = neg ? -b : b
  const cents = a % 100n
  return `${neg ? '-' : ''}${a / 100n}${cents ? `.${cents.toString().padStart(2, '0')}` : ''}`
}

/** Sume exacte pe monedă; o valoare lipsă nu e zero și se numără separat. */
export class SumByCurrency {
  private acc = new Map<string, bigint>()
  missing = 0
  add(value: string | null, currency: string | null) {
    if (value === null || currency === null) {
      this.missing++
      return
    }
    this.acc.set(currency, (this.acc.get(currency) ?? 0n) + toBani(value))
  }
  result(): Sums {
    return Object.fromEntries(
      [...this.acc.entries()]
        .sort(([a], [b]) => (a === 'RON' ? -1 : b === 'RON' ? 1 : a.localeCompare(b)))
        .map(([c, b]) => [c, fromBani(b)]),
    )
  }
}

const party = (p: RawParty): Party => ({ cui: p[0], name: p[1] })
export const partyKey = (p: Party) => p.cui ?? `nume:${p.name ?? ''}`

function noticeOut(l: Loaded, n: Row) {
  return {
    pub: n[0],
    date: n[1],
    type: n[2],
    procedure: n[3],
    buyers: n[4].map((i) => party(l.snap.buyers[i] as RawParty)),
    winners: n[5].map((i) => party(l.snap.winners[i] as RawParty)),
    value: n[6],
    currency: n[7],
    frameworkValue: n[8],
    frameworkCurrency: n[9],
    cpv: n[10],
    chitanta: n[11] == null ? null : (l.snap.fetches[n[11]] ?? null),
  }
}
export type NoticeOut = ReturnType<typeof noticeOut>

const asText = (v: unknown) => (typeof v === 'number' ? String(v) : v)
export const VIEWS = ['cumparatori', 'castigatori', 'anunturi'] as const
export const PAGE = 50

export const procurementInput = z.object({
  an: z.preprocess(asText, z.string().regex(/^\d{4}$/)).optional(),
  vedere: z.enum(VIEWS).optional(),
  q: z.preprocess(asText, z.string().max(80)).optional(),
  cumparator: z.preprocess(asText, z.string().max(200)).optional(),
  castigator: z.preprocess(asText, z.string().max(200)).optional(),
  pagina: z.number().int().min(1).max(500).optional(),
})
export type ProcurementInput = z.infer<typeof procurementInput>

export const getProcurement = createServerFn({ method: 'GET' })
  .validator(procurementInput)
  .handler(async ({ data }) => {
    const l = await load()
    const year = data.an && l.years.includes(data.an) ? data.an : (l.years.at(-1) as string)
    const view = data.cumparator || data.castigator ? 'anunturi' : (data.vedere ?? 'cumparatori')
    const tokens = fold(data.q ?? '')
      .split(' ')
      .filter(Boolean)
    const inYear = l.snap.notices.filter((n) => n[1].startsWith(year))

    const total = new SumByCurrency()
    const framework = new SumByCurrency()
    let frameworkCount = 0
    for (const n of inYear) {
      if (n[8] !== null) {
        frameworkCount++
        framework.add(n[8], n[9])
      } else total.add(n[6], n[7])
    }
    // Cele mai mari anunțuri (fără acord-cadru) rămân vizibile: pot domina totalul.
    const largest = inYear
      .filter((n) => n[8] === null && n[6] !== null && n[7] === 'RON')
      .sort((a, b) => compareDecimal(b[6] as string, a[6] as string))
      .slice(0, 5)
      .map((n) => noticeOut(l, n))
    const summary = {
      notices: inYear.length,
      contractNotices: inYear.length - frameworkCount,
      value: total.result(),
      missingValue: total.missing,
      frameworkNotices: frameworkCount,
      frameworkValue: framework.result(),
      largest,
    }

    const page = data.pagina ?? 1
    const base = {
      year,
      years: l.years,
      view,
      summary,
      page,
      verified: isSourceActive('ted-ro'),
      months: Object.keys(l.snap.months).filter((k) => k.startsWith(year)).length,
      missingMonths: l.snap.missingMonths.filter((k) => k.startsWith(year)),
      fetchedAt: l.snap.fetchedAt,
    }

    if (view === 'anunturi') {
      const match = (idx: number[], table: RawParty[], key?: string) =>
        !key || idx.some((i) => partyKey(party(table[i] as RawParty)) === key)
      const rows = inYear
        .filter((n) => match(n[4], l.snap.buyers, data.cumparator))
        .filter((n) => match(n[5], l.snap.winners, data.castigator))
        .filter(
          (n) =>
            tokens.length === 0 ||
            tokens.every(
              (t) =>
                n[0].includes(t) ||
                n[4].some((i) => l.buyerText[i]?.includes(t)) ||
                n[5].some((i) => l.winnerText[i]?.includes(t)),
            ),
        )
        .sort((a, b) => b[1].localeCompare(a[1]) || b[0].localeCompare(a[0]))
      const find = (key: string | undefined, table: RawParty[]) => {
        if (!key) return null
        const p = table.find((x) => partyKey(party(x)) === key)
        return p ? party(p) : { cui: null, name: key }
      }
      const sums = new SumByCurrency()
      for (const n of rows) if (n[8] === null) sums.add(n[6], n[7])
      return {
        ...base,
        filter: {
          buyer: find(data.cumparator, l.snap.buyers),
          winner: find(data.castigator, l.snap.winners),
          value: sums.result(),
          missingValue: sums.missing,
        },
        total: rows.length,
        notices: rows.slice((page - 1) * PAGE, page * PAGE).map((n) => noticeOut(l, n)),
        parties: [],
      }
    }

    const isBuyer = view === 'cumparatori'
    const table = isBuyer ? l.snap.buyers : l.snap.winners
    const text = isBuyer ? l.buyerText : l.winnerText
    const groups = new Map<
      string,
      { party: Party; count: number; frameworks: number; sums: SumByCurrency }
    >()
    for (const n of inYear) {
      // Un anunț cu mai mulți cumpărători (achiziție comună) se numără la fiecare,
      // dar suma lui nu se împarte și nu se adună de două ori într-un total.
      for (const i of isBuyer ? n[4] : n[5]) {
        if (tokens.length && !tokens.every((t) => text[i]?.includes(t))) continue
        const p = party(table[i] as RawParty)
        const k = partyKey(p)
        const g = groups.get(k) ?? { party: p, count: 0, frameworks: 0, sums: new SumByCurrency() }
        g.count++
        if (n[8] !== null) g.frameworks++
        else if (isBuyer) g.sums.add(n[6], n[7])
        groups.set(k, g)
      }
    }
    const list = [...groups.entries()].map(([key, g]) => ({
      key,
      ...g.party,
      count: g.count,
      frameworks: g.frameworks,
      value: isBuyer ? g.sums.result() : null,
      missingValue: isBuyer ? g.sums.missing : null,
    }))
    list.sort((a, b) => {
      if (isBuyer) {
        const av = a.value?.RON
        const bv = b.value?.RON
        if (av && bv) return compareDecimal(bv, av)
        if (av) return -1
        if (bv) return 1
      }
      return b.count - a.count || (a.name ?? '').localeCompare(b.name ?? '', 'ro')
    })
    return {
      ...base,
      filter: null,
      total: list.length,
      notices: [],
      parties: list.slice((page - 1) * PAGE, page * PAGE),
    }
  })

export const procurementQuery = (input: ProcurementInput) =>
  queryOptions({
    queryKey: ['procurement', input],
    queryFn: () => getProcurement({ data: input }),
    placeholderData: (prev) => prev,
  })

/**
 * Anunțurile TED ale unui cumpărător, pe ani (pentru pagina unei localități).
 * Valoarea adună doar contractele fără acord-cadru, exact, în lei.
 */
export async function buyerActivity(cui: string) {
  const l = await load()
  const idx = l.snap.buyers.findIndex((b) => b[0] === cui)
  if (idx < 0) return []
  const byYear = new Map<string, { notices: number; frameworks: number; sums: SumByCurrency }>()
  for (const n of l.snap.notices) {
    if (!n[4].includes(idx)) continue
    const y = n[1].slice(0, 4)
    const g = byYear.get(y) ?? { notices: 0, frameworks: 0, sums: new SumByCurrency() }
    g.notices++
    if (n[8] !== null) g.frameworks++
    else g.sums.add(n[6], n[7])
    byYear.set(y, g)
  }
  return [...byYear.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([year, g]) => ({
      year,
      notices: g.notices,
      frameworks: g.frameworks,
      value: g.sums.result(),
    }))
}

let countsCache: Promise<{ year: string; counts: Map<string, number> }> | undefined
/** Numărul de anunțuri TED pe CUI de cumpărător, în ultimul an din instantaneu. */
export function latestYearCountsByCui() {
  countsCache ??= load().then((l) => {
    const year = l.years.at(-1) as string
    const counts = new Map<string, number>()
    for (const n of l.snap.notices) {
      if (!n[1].startsWith(year)) continue
      for (const i of n[4]) {
        const cui = l.snap.buyers[i]?.[0]
        if (cui) counts.set(cui, (counts.get(cui) ?? 0) + 1)
      }
    }
    return { year, counts }
  })
  return countsCache
}

/** Profilul unui câștigător (după CUI): pe ani, cumpărătorii, ultimele anunțuri. */
export const getWinner = createServerFn({ method: 'GET' })
  .validator(z.object({ cui: z.string().regex(/^\d{2,10}$/) }))
  .handler(async ({ data }) => {
    const l = await load()
    const idx = l.snap.winners.findIndex((w) => w[0] === data.cui)
    if (idx < 0) return null
    const won = l.snap.notices.filter((n) => n[5].includes(idx))
    const years = new Map<string, number>()
    const buyers = new Map<number, number>()
    for (const n of won) {
      const y = n[1].slice(0, 4)
      years.set(y, (years.get(y) ?? 0) + 1)
      for (const b of n[4]) buyers.set(b, (buyers.get(b) ?? 0) + 1)
    }
    return {
      party: party(l.snap.winners[idx] as RawParty),
      total: won.length,
      shared: won.filter((n) => n[5].length > 1).length,
      years: [...years.entries()].sort(([a], [b]) => a.localeCompare(b)),
      buyers: [...buyers.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 15)
        .map(([i, count]) => ({ ...party(l.snap.buyers[i] as RawParty), count })),
      buyersTotal: buyers.size,
      recent: [...won]
        .sort((a, b) => b[1].localeCompare(a[1]))
        .slice(0, 20)
        .map((n) => noticeOut(l, n)),
      verified: isSourceActive('ted-ro'),
      fetchedAt: l.snap.fetchedAt,
    }
  })

/**
 * Câștigătorii TED cu CUI care se potrivesc textului (nume sau cod fiscal), pentru căutarea
 * din antet. Cei fără CUI nu au fișă, deci nu apar. Sursa neverificată nu se caută în producție.
 */
export async function findWinners(q: string, limit: number, preview = false) {
  if (!isSourceActive('ted-ro') && !preview) return []
  const l = await load()
  const tokens = fold(q).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const exact = q.trim()
  const hits: { cui: string; name: string; won: number }[] = []
  const won = new Map<number, number>()
  for (let i = 0; i < l.winnerText.length; i++) {
    const w = l.snap.winners[i] as RawParty
    if (!w[0] || !tokens.every((t) => (l.winnerText[i] as string).includes(t))) continue
    won.set(i, 0)
  }
  if (won.size === 0) return []
  for (const n of l.snap.notices)
    for (const i of n[5]) if (won.has(i)) won.set(i, (won.get(i) ?? 0) + 1)
  for (const [i, count] of won) {
    const [cui, name] = l.snap.winners[i] as RawParty
    hits.push({ cui: cui as string, name: name ?? cui ?? '', won: count })
  }
  return hits
    .sort((a, b) => Number(b.cui === exact) - Number(a.cui === exact) || b.won - a.won)
    .slice(0, limit)
}

export const winnerQuery = (cui: string) =>
  queryOptions({ queryKey: ['winner', cui], queryFn: () => getWinner({ data: { cui } }) })

/** Câștigătorii cei mai frecvenți ai unui cumpărător (după CUI), pe toți anii. */
export async function buyerWinners(cui: string, limit = 10) {
  const l = await load()
  const idx = l.snap.buyers.findIndex((b) => b[0] === cui)
  if (idx < 0) return []
  const counts = new Map<number, number>()
  for (const n of l.snap.notices) {
    if (!n[4].includes(idx)) continue
    for (const w of n[5]) counts.set(w, (counts.get(w) ?? 0) + 1)
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([i, count]) => ({ ...party(l.snap.winners[i] as RawParty), count }))
}
