import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import judeteGeo from '../data/judete.geo.json'
import { localityResults } from './elections'
import { subordinates } from './entities'
import { euProjects } from './eu-projects'
import { compareDecimal, divRound, median, perCapita, percent, toBani } from './money'
import { nearestByPopulation, type Summary, summarize } from './peers'
import { pnrrPayments } from './pnrr-payments'
import { isSourceActive } from './preview'
import { buyerActivity } from './procurement'
import { fold } from './text'

const money = z.string().regex(/^-?\d+(\.\d{1,2})?$/)
const snapshotSchema = z.object({
  sourceId: z.literal('mdlpa-bugete-locale-uat'),
  unit: z.literal('lei'),
  keys: z.array(z.string()).min(1),
  population: z.object({
    year: z.number().int(),
    url: z.url(),
    sha256: z.string(),
    byYear: z
      .object({ sourceId: z.literal('insse-tempo'), matrix: z.string(), sha256: z.string() })
      .nullish(),
  }),
  files: z.record(
    z.string(),
    z.object({ url: z.url(), sha256: z.string(), fetchedAt: z.string(), period: z.string() }),
  ),
  entities: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      county: z.string(),
      kind: z.enum(['municipiu', 'oras', 'comuna', 'sector', 'judet']),
      siruta: z.string().nullable(),
      cui: z.string().nullable(),
      population: z.number().int().positive().nullable(),
      populationByYear: z.record(z.string(), z.number().int().positive()).optional(),
    }),
  ),
  years: z.record(z.string(), z.record(z.string(), z.array(money.nullable()))),
  signals: z.array(z.string()),
})

type Snapshot = z.infer<typeof snapshotSchema>
export type LocalEntity = Snapshot['entities'][number]
export type Kind = LocalEntity['kind']

export const FUNCTIONS = [
  '50.02',
  '59.02',
  '65.02',
  '66.02',
  '67.02',
  '68.02',
  '70.02',
  '74.02',
  '80.02',
  '81.02',
  '83.02',
  '84.02',
  '87.02',
] as const
export const ECONOMIC = ['10', '20', '30', '57', '70'] as const

export const INDICATORS = [
  'cheltuieli_loc',
  'proprii_loc',
  'pondere_proprii',
  'investitii_loc',
  'personal_loc',
] as const
export type Indicator = (typeof INDICATORS)[number]

type Loaded = {
  snap: Snapshot
  byId: Map<string, LocalEntity>
  keyIndex: Map<string, number>
  years: string[]
  counties: string[]
  haystack: Map<string, string>
}

/** Regiunea de dezvoltare (NUTS 2) a fiecărui județ, din contururile GISCO. */
const REGION_OF: Record<string, string> = Object.fromEntries(
  judeteGeo.features.map((f) => [f.properties.county, f.properties.nuts.slice(0, 4)]),
)

let cache: Promise<Loaded> | undefined
function load(): Promise<Loaded> {
  cache ??= import('../data/bugete-locale.json').then(({ default: raw }) => {
    const snap = snapshotSchema.parse(raw)
    // Populația pe ani (INS TEMPO) apare numai după verificarea sursei.
    if (!isSourceActive('insse-tempo')) {
      for (const e of snap.entities) e.populationByYear = undefined
    }
    return {
      snap,
      byId: new Map(snap.entities.map((e) => [e.id, e])),
      keyIndex: new Map(snap.keys.map((k, i) => [k, i])),
      years: Object.keys(snap.years).sort(),
      counties: [...new Set(snap.entities.map((e) => e.county))].sort((a, b) =>
        a.localeCompare(b, 'ro'),
      ),
      haystack: new Map(snap.entities.map((e) => [e.id, fold(`${e.name} ${e.county}`)])),
    }
  })
  return cache
}

function value(l: Loaded, year: string, id: string, key: string): string | null {
  const i = l.keyIndex.get(key)
  if (i === undefined) throw new Error(`Cheie lipsă din instantaneu: ${key}`)
  return l.snap.years[year]?.[id]?.[i] ?? null
}

/**
 * Populația folosită pentru anul bugetar: cea de la 1 ianuarie a aceluiași an (INS TEMPO),
 * altfel cea din fișierul MDLPA (un singur an, spus pe pagină).
 */
export function populationFor(
  l: Pick<Loaded, 'snap'>,
  e: LocalEntity,
  year: string,
): { value: number; year: string; source: 'tempo' | 'mdlpa' } | null {
  const y = e.populationByYear?.[year]
  if (y) return { value: y, year, source: 'tempo' }
  if (e.population) {
    return { value: e.population, year: String(l.snap.population.year), source: 'mdlpa' }
  }
  return null
}

const popValue = (l: Loaded, e: LocalEntity, year: string) =>
  populationFor(l, e, year)?.value ?? null

function indicator(l: Loaded, year: string, e: LocalEntity, ind: Indicator): string | null {
  const v = (k: string) => value(l, year, e.id, k)
  const pop = popValue(l, e, year)
  switch (ind) {
    case 'cheltuieli_loc':
      return perCapita(v('economic.total'), pop)
    case 'proprii_loc':
      return perCapita(v('venituri.49.90'), pop)
    case 'pondere_proprii':
      return percent(v('venituri.49.90'), v('venituri.total'))
    case 'investitii_loc':
      return perCapita(v('economic.70'), pop)
    case 'personal_loc':
      return perCapita(v('economic.10'), pop)
  }
}

const asText = (v: unknown) => (typeof v === 'number' ? String(v) : v)

export const listInput = z.object({
  judet: z.string().max(40).optional(),
  tip: z.enum(['municipiu', 'oras', 'comuna', 'sector']).optional(),
  indicator: z.enum(INDICATORS).optional(),
  an: z.preprocess(asText, z.string().regex(/^\d{4}$/)).optional(),
  q: z.preprocess(asText, z.string().max(80)).optional(),
  ordine: z.enum(['desc', 'asc']).optional(),
  pagina: z.number().int().min(1).max(200).optional(),
  nivel: z.enum(['regiuni', 'judete', 'localitati']).optional(),
  regiune: z
    .string()
    .regex(/^RO\d{2}$/)
    .optional(),
})
export type ListInput = z.infer<typeof listInput>
export const LIST_PAGE = 50

export const listLocalities = createServerFn({ method: 'GET' })
  .validator(listInput)
  .handler(async ({ data }) => {
    const l = await load()
    const year = data.an && l.years.includes(data.an) ? data.an : (l.years.at(-1) as string)
    const ind = data.indicator ?? 'cheltuieli_loc'
    const tokens = fold(data.q ?? '')
      .split(' ')
      .filter(Boolean)
    const rows = l.snap.entities
      .filter((e) => e.kind !== 'judet')
      .filter((e) => !data.judet || e.county === data.judet)
      .filter((e) => !data.tip || e.kind === data.tip)
      .filter((e) => tokens.every((t) => (l.haystack.get(e.id) ?? '').includes(t)))
      .map((e) => ({ ...e, population: popValue(l, e, year), value: indicator(l, year, e, ind) }))
    const dir = data.ordine === 'asc' ? 1 : -1
    // Valorile lipsă la final, indiferent de ordine: lipsa nu e zero.
    rows.sort((a, b) =>
      a.value === null
        ? 1
        : b.value === null
          ? -1
          : dir * compareDecimal(a.value, b.value) || a.name.localeCompare(b.name, 'ro'),
    )
    const page = data.pagina ?? 1
    // Pentru harta pe UAT-uri: valoarea fiecărei localități din județ, după SIRUTA.
    const bySiruta: Record<string, { id: string; value: string | null }> = {}
    if (data.judet || data.nivel === 'localitati') {
      for (const e of l.snap.entities) {
        if ((data.judet && e.county !== data.judet) || e.kind === 'judet' || !e.siruta) continue
        if (data.tip && e.kind !== data.tip) continue
        bySiruta[e.siruta] = { id: e.id, value: indicator(l, year, e, ind) }
      }
    }
    return {
      bySiruta,
      byCounty: countyAggregates(l, year, ind, data.tip),
      byRegion: countyAggregates(l, year, ind, data.tip, (c) => REGION_OF[c]),
      year,
      years: l.years,
      indicator: ind,
      counties: l.counties,
      total: rows.length,
      totalAll: l.snap.entities.filter((e) => e.kind !== 'judet').length,
      page,
      rows: rows.slice((page - 1) * LIST_PAGE, page * LIST_PAGE),
      verified: isSourceActive('mdlpa-bugete-locale-uat'),
    }
  })

export const localitiesQuery = (input: ListInput) =>
  queryOptions({
    queryKey: ['localities', input],
    queryFn: () => listLocalities({ data: input }),
    placeholderData: (prev) => prev,
  })

export const detailInput = z.object({
  id: z.string().max(40),
  an: z.preprocess(asText, z.string().regex(/^\d{4}$/)).optional(),
})

export async function loadLocality(data: z.infer<typeof detailInput>) {
  {
    const l = await load()
    const e = l.byId.get(data.id)
    if (!e) return null
    const year = data.an && l.years.includes(data.an) ? data.an : (l.years.at(-1) as string)
    const pop = populationFor(l, e, year)
    const peers = l.snap.entities.filter(
      (p) => p.id !== e.id && p.county === e.county && p.kind === e.kind && popValue(l, p, year),
    )
    const fn = FUNCTIONS.map((code) => {
      const amount = value(l, year, e.id, `functional.${code}`)
      const peerValues = peers
        .map((p) => perCapita(value(l, year, p.id, `functional.${code}`), popValue(l, p, year)))
        .filter((x): x is string => x !== null)
      return {
        code,
        amount,
        perCapita: perCapita(amount, pop?.value ?? null),
        peerMedian: median(peerValues),
      }
    })
    const economic = ECONOMIC.map((code) => {
      const amount = value(l, year, e.id, `economic.${code}`)
      return { code, amount, perCapita: perCapita(amount, pop?.value ?? null) }
    })
    const trend = l.years.map((y) => ({
      year: y,
      revenue: value(l, y, e.id, 'venituri.total'),
      own: value(l, y, e.id, 'venituri.49.90'),
      spending: value(l, y, e.id, 'economic.total'),
      spendingPerCapita: perCapita(value(l, y, e.id, 'economic.total'), popValue(l, e, y)),
      population: populationFor(l, e, y),
    }))
    const file = l.snap.files[year]
    const procurement = e.cui ? await buyerActivity(e.cui) : []
    const elections = e.siruta ? await localityResults(e.siruta) : []
    // Cheia din instantaneu: SIRUTA; Bucureștiul nu are SIRUTA în bugete.
    const projects = e.kind === 'judet' ? null : await euProjects(e.siruta ?? e.id)
    const pnrr = await pnrrPayments(e.id)
    const institutions = e.cui ? await subordinates(e.cui) : null
    const countyCouncil =
      e.kind === 'judet'
        ? null
        : (l.snap.entities.find((x) => x.kind === 'judet' && x.county === e.county)?.id ?? null)
    return {
      elections,
      institutions,
      projects,
      pnrr,
      countyCouncil,
      procurement,
      entity: e,
      year,
      years: l.years,
      revenue: value(l, year, e.id, 'venituri.total'),
      own: value(l, year, e.id, 'venituri.49.90'),
      spending: value(l, year, e.id, 'economic.total'),
      ownShare: percent(
        value(l, year, e.id, 'venituri.49.90'),
        value(l, year, e.id, 'venituri.total'),
      ),
      functions: fn,
      economic,
      trend,
      peers: peers.length,
      population: pop,
      file,
      verified: isSourceActive('mdlpa-bugete-locale-uat'),
    }
  }
}

/** Câte primării acoperă din venituri proprii mai puțin de 30% din încasări, în ultimul an. */
export async function lowOwnRevenue() {
  const l = await load()
  const year = l.years.at(-1) as string
  const shares = l.snap.entities
    .filter((e) => e.kind !== 'judet')
    .map((e) => indicator(l, year, e, 'pondere_proprii'))
    .filter((v): v is string => v !== null)
  return {
    year,
    count: shares.filter((v) => compareDecimal(v, '30') < 0).length,
    total: shares.length,
    verified: isSourceActive('mdlpa-bugete-locale-uat'),
  }
}

export const PEER_GROUP_SIZE = 30
export const PEER_MIN = 8

export type PeerMetric = { indicator: Indicator; value: string | null } & Summary
export type PeerComparison = {
  year: string
  kind: Exclude<Kind, 'judet'>
  population: number
  groupSize: number
  populationRange: [number, number]
  metrics: PeerMetric[]
  verified: boolean
}

/**
 * Compară o localitate cu cele mai apropiate 30 de localități de același tip după populație
 * (din toată țara). Fără scor: valoare, mediană, interval mijlociu și poziție. Localitatea
 * aleasă nu intră în grup. Dacă sunt mai puțin de 8 localități cu populație, nu comparăm.
 */
export async function loadPeers(data: z.infer<typeof detailInput>): Promise<PeerComparison | null> {
  const l = await load()
  const e = l.byId.get(data.id)
  if (!e || e.kind === 'judet') return null
  const year = data.an && l.years.includes(data.an) ? data.an : (l.years.at(-1) as string)
  const pop = popValue(l, e, year)
  if (!pop) return null
  const pool = l.snap.entities
    .filter((p) => p.kind === e.kind)
    .flatMap((p) => {
      const pv = popValue(l, p, year)
      return pv ? [{ id: p.id, population: pv }] : []
    })
  const group = nearestByPopulation({ id: e.id, population: pop }, pool, PEER_GROUP_SIZE)
  if (group.length < PEER_MIN) return null
  const metrics: PeerMetric[] = INDICATORS.map((ind) => {
    const own = indicator(l, year, e, ind)
    const peerValues = group.map((g) => {
      const pe = l.byId.get(g.id)
      return pe ? indicator(l, year, pe, ind) : null
    })
    return {
      indicator: ind,
      value: own,
      ...summarize(own, peerValues, ind === 'pondere_proprii' ? 1 : 0, PEER_MIN),
    }
  })
  if (metrics.every((x) => x.value === null)) return null
  const pops = group.map((g) => g.population)
  return {
    year,
    kind: e.kind,
    population: pop,
    groupSize: group.length,
    populationRange: [Math.min(...pops), Math.max(...pops)],
    metrics,
    verified: isSourceActive('mdlpa-bugete-locale-uat'),
  }
}

export const getPeers = createServerFn({ method: 'GET' })
  .validator(detailInput)
  .handler(({ data }) => loadPeers(data))

export const peersQuery = (id: string, an?: string) =>
  queryOptions({
    queryKey: ['locality-peers', id, an ?? null],
    queryFn: () => getPeers({ data: { id, an } }),
  })

export const getLocality = createServerFn({ method: 'GET' })
  .validator(detailInput)
  .handler(({ data }) => loadLocality(data))

export const localityQuery = (id: string, an?: string) =>
  queryOptions({
    queryKey: ['locality', id, an],
    queryFn: () => getLocality({ data: { id, an } }),
  })

/**
 * Agregat pe zone (județ sau regiune; fără consiliile județene): sumă de lei / sumă de
 * locuitori, exact. `groupOf` dă zona fiecărui județ.
 */
function countyAggregates(
  l: Loaded,
  year: string,
  ind: Indicator,
  tip: Kind | undefined,
  groupOf: (county: string) => string | undefined = (c) => c,
): Record<string, string> {
  const key: Record<Indicator, [string, string | null]> = {
    cheltuieli_loc: ['economic.total', null],
    proprii_loc: ['venituri.49.90', null],
    pondere_proprii: ['venituri.49.90', 'venituri.total'],
    investitii_loc: ['economic.70', null],
    personal_loc: ['economic.10', null],
  }
  const [num, den] = key[ind]
  const acc = new Map<string, { n: bigint; d: bigint }>()
  for (const e of l.snap.entities) {
    const pop = popValue(l, e, year)
    if (e.kind === 'judet' || (tip && e.kind !== tip) || !pop) continue
    const nv = value(l, year, e.id, num)
    const dv = den ? value(l, year, e.id, den) : null
    if (nv === null || (den && dv === null)) continue
    const g = groupOf(e.county)
    if (g === undefined) continue
    const a = acc.get(g) ?? { n: 0n, d: 0n }
    a.n += toBani(nv)
    // Locuitorii sectoarelor sunt aceiași cu ai municipiului București: când adunăm
    // primăria generală și sectoarele, îi numărăm o singură dată (din PMB).
    const samePeople = !tip && e.kind === 'sector'
    a.d += den ? toBani(dv as string) : samePeople ? 0n : BigInt(pop) * 100n
    acc.set(g, a)
  }
  const out: Record<string, string> = {}
  for (const [county, { n, d }] of acc) {
    if (d === 0n) continue
    if (den) {
      const tenths = divRound(n * 1000n, d)
      out[county] = `${tenths / 10n}.${(tenths < 0n ? -tenths : tenths) % 10n}`
    } else {
      out[county] = divRound(n, d).toString()
    }
  }
  return out
}

/** Localitatea al cărei buget e al primăriei cu acest CUI, cu cifrele ultimului an. */
export async function localityByCui(cui: string) {
  const l = await load()
  const e = l.snap.entities.find((x) => x.cui === cui)
  if (!e) return null
  const year = l.years.at(-1) as string
  return {
    id: e.id,
    name: e.name,
    kind: e.kind,
    year,
    spending: value(l, year, e.id, 'economic.total'),
    perCapita: indicator(l, year, e, 'cheltuieli_loc'),
  }
}

/** Căutare rapidă după nume (pentru căsuța de căutare din antet). */
export async function findLocalities(q: string, limit: number) {
  const l = await load()
  const tokens = fold(q).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const first = tokens[0] as string
  return l.snap.entities
    .filter(
      (e) => e.kind !== 'judet' && tokens.every((t) => (l.haystack.get(e.id) ?? '').includes(t)),
    )
    .sort(
      (a, b) =>
        Number(fold(b.name).startsWith(first)) - Number(fold(a.name).startsWith(first)) ||
        a.name.localeCompare(b.name, 'ro'),
    )
    .slice(0, limit)
    .map((e) => ({ id: e.id, name: e.name, county: e.county, kind: e.kind }))
}
