import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { z } from 'zod'
import { compareDecimal, toBani } from './money'
import { isSourceActive } from './preview'

/**
 * Autostrăzile și drumurile expres, din extrasul OpenStreetMap (ETL-ul `autostrazi`).
 * Starea e cea din OSM, iar lungimea e măsurată pe hartă, pe teritoriul României: nu e
 * lungimea oficială a CNAIR. Harta se calculează pe server (aceeași proiecție ca harta
 * județelor), deci browserul primește doar traseele deja desenate, nu coordonatele.
 */

export const STATUSES = ['exploatare', 'constructie', 'planificat'] as const
export type Status = (typeof STATUSES)[number]
export const KINDS = ['autostrada', 'drum_expres'] as const

const km = z.string().regex(/^\d+\.\d$/)
const kmByStatus = z.object({ exploatare: km, constructie: km, planificat: km })
const snapshotSchema = z.object({
  sourceId: z.literal('osm-autostrazi'),
  url: z.url(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  fetchedAt: z.string().optional(),
  osmTimestamp: z.string().nullable(),
  license: z.string(),
  attribution: z.string(),
  roads: z.array(
    z.object({
      ref: z.string(),
      kind: z.enum(KINDS),
      name: z.string().nullable(),
      km: kmByStatus,
      ways: z.number().int().positive(),
    }),
  ),
  totals: z.object({ autostrada: kmByStatus, drum_expres: kmByStatus }),
  unnamedKm: kmByStatus,
  lines: z.array(
    z.object({
      ref: z.string().nullable(),
      status: z.enum(STATUSES),
      coords: z.array(z.tuple([z.number(), z.number()])).min(2),
    }),
  ),
})

export const MAP_W = 640
export const MAP_H = 440

export type MotorwayView = {
  verified: boolean
  osmTimestamp: string | null
  fetchedAt: string | null
  attribution: string
  url: string
  roads: z.infer<typeof snapshotSchema>['roads']
  totals: z.infer<typeof snapshotSchema>['totals']
  unnamedKm: z.infer<typeof snapshotSchema>['unnamedKm']
  counties: string[]
  lines: { ref: string | null; status: Status; d: string }[]
  /** Lungimea oficială a autostrăzilor (Eurostat road_if_motorwa), pe ani. */
  official: { verified: boolean; series: { year: string; km: string }[] } | null
  /** Proiectele CNIR (sursă oficială), pe autostradă; cheia '' = fără număr de autostradă. */
  cnir: { verified: boolean; fetchedAt: string; byRef: Record<string, CnirProject[]> } | null
  /** Contractele TED care numesc autostrada în titlu (cuvântul „autostradă” și numărul). */
  contracts: { verified: boolean; byRef: Record<string, RefContracts> } | null
}

export type CnirProject = {
  id: string
  title: string
  link: string
  kind: 'proiectare_executie' | 'supervizare' | 'studiu'
  status: string | null
  progress: number | null
  lengthKm: string | null
  value: string | null
  currency: string | null
  vat: string | null
  /** Valoarea estimată a unei licitații neatribuite: altă măsură decât valoarea contractului. */
  estimatedValue: string | null
  estimatedCurrency: string | null
  contractor: string | null
}

export type RefContracts = {
  count: number
  withValue: number
  totalEur: string
  top: {
    title: string
    year: number
    valueEur: string | null
    winner: string | null
    url: string
  }[]
}

const fromCents = (c: bigint) => {
  const neg = c < 0n
  const a = neg ? -c : c
  return `${neg ? '-' : ''}${a / 100n}.${(a % 100n).toString().padStart(2, '0')}`
}

const MENTION = /\b(A\d{1,2}|DEx\d{1,2})\b/g

// Drumuri de legătură spre autostradă: numesc autostrada, dar nu sunt lucrări pe ea.
const LINK_ROAD = /leg[aă]tur|conexiun|racord/

/**
 * Autostrăzile numite în titlul unui contract. Contează doar titlurile care conțin și cuvântul
 * „autostradă” (sau „drum expres”, pentru DEx), ca „drum de legătură între A1 și DN7” să nu fie
 * atribuit autostrăzii A1. Titlurile despre drumuri de legătură sau conexiuni nu se atribuie.
 */
export function refsInTitle(title: string): string[] {
  const t = title.toLowerCase()
  if (LINK_ROAD.test(t)) return []
  const motorway = /autostr[aă]d/.test(t)
  const express = /drum(ul)? expres/.test(t)
  const out = new Set<string>()
  for (const m of title.matchAll(MENTION)) {
    const ref = m[1] as string
    if (ref.startsWith('A') ? motorway : express) out.add(ref)
  }
  return [...out]
}

type TedSnap = {
  columns: string[]
  winners: [string | null, string | null][]
  rows: unknown[][]
}

export function contractsByRef(snap: TedSnap, top = 5): Record<string, RefContracts> {
  const ix = Object.fromEntries(snap.columns.map((c, i) => [c, i])) as Record<string, number>
  const acc = new Map<
    string,
    { count: number; withValue: number; cents: bigint; rows: RefContracts['top'] }
  >()
  for (const r of snap.rows) {
    const title = (r[ix.title as number] as string | null) ?? ''
    const refs = refsInTitle(title)
    if (refs.length === 0) continue
    const value = r[ix.valueEur as number] as string | null
    const w = r[ix.winner as number] as number | null
    const row = {
      title,
      year: r[ix.year as number] as number,
      valueEur: value,
      winner: w === null ? null : (snap.winners[w]?.[1] ?? snap.winners[w]?.[0] ?? null),
      url: `https://${r[ix.url as number] as string}`,
    }
    for (const ref of refs) {
      const a = acc.get(ref) ?? { count: 0, withValue: 0, cents: 0n, rows: [] }
      a.count++
      if (value !== null) {
        a.withValue++
        a.cents += toBani(value)
      }
      a.rows.push(row)
      acc.set(ref, a)
    }
  }
  return Object.fromEntries(
    [...acc.entries()].map(([ref, a]) => [
      ref,
      {
        count: a.count,
        withValue: a.withValue,
        totalEur: fromCents(a.cents),
        top: [...a.rows]
          .filter((x) => x.valueEur !== null)
          .sort((x, y) => compareDecimal(y.valueEur as string, x.valueEur as string))
          .slice(0, top),
      },
    ]),
  )
}

// Instantaneul ajunge pe main abia după publicare: până atunci pagina spune că lipsește.
const files = import.meta.glob(
  ['../data/autostrazi.json', '../data/cnir-proiecte.json', '../data/drumuri-ted.json'],
  { import: 'default' },
)

export async function loadOfficialKm(): Promise<MotorwayView['official']> {
  const { default: raw } = (await import('../data/indicatori.json')) as unknown as {
    default: {
      indicators: {
        id: string
        series: Record<string, Record<string, [string | null, string | null]>>
      }[]
    }
  }
  const ind = raw.indicators.find((i) => i.id === 'autostrazi_km')
  const ro = ind?.series.RO
  if (!ro) return null
  const series = Object.entries(ro)
    .filter(([, [v]]) => v !== null)
    .map(([year, [v]]) => ({ year, km: v as string }))
    .sort((a, b) => a.year.localeCompare(b.year))
  return { verified: isSourceActive('eurostat-indicatori'), series }
}

async function loadCnir(): Promise<MotorwayView['cnir']> {
  const load = files['../data/cnir-proiecte.json']
  if (!load) return null
  const snap = (await load()) as {
    fetchedAt: string
    projects: (CnirProject & { ref: string | null })[]
  }
  const byRef: Record<string, CnirProject[]> = {}
  for (const p of snap.projects) {
    const key = p.ref ?? ''
    byRef[key] ??= []
    ;(byRef[key] as CnirProject[]).push({
      id: p.id,
      title: p.title,
      link: p.link,
      kind: p.kind,
      status: p.status,
      progress: p.progress,
      lengthKm: p.lengthKm,
      value: p.value,
      currency: p.currency,
      vat: p.vat,
      estimatedValue: p.estimatedValue ?? null,
      estimatedCurrency: p.estimatedCurrency ?? null,
      contractor: p.contractor,
    })
  }
  return { verified: isSourceActive('cnir-proiecte'), fetchedAt: snap.fetchedAt, byRef }
}

async function loadContracts(): Promise<MotorwayView['contracts']> {
  const load = files['../data/drumuri-ted.json']
  if (!load) return null
  return { verified: isSourceActive('ted-csv'), byRef: contractsByRef((await load()) as TedSnap) }
}

/** Adună două lungimi zecimale cu o zecimală, fără float. */
export function addKm(a: string, b: string): string {
  const tenth = (s: string) => {
    const [i = '0', f = '0'] = s.split('.')
    return BigInt(i) * 10n + BigInt(f)
  }
  const t = tenth(a) + tenth(b)
  return `${t / 10n}.${t % 10n}`
}

let cache: Promise<MotorwayView | null> | undefined
export function loadMotorways(): Promise<MotorwayView | null> {
  cache ??= (async () => {
    const load = files['../data/autostrazi.json']
    if (!load) return null
    const snap = snapshotSchema.parse(await load())
    const { default: judete } = (await import('../data/judete.geo.json')) as unknown as {
      default: FeatureCollection<Geometry>
    }
    const projection = geoMercator().fitSize([MAP_W, MAP_H], judete)
    const path = geoPath(projection).digits(1)
    return {
      verified: isSourceActive('osm-autostrazi'),
      osmTimestamp: snap.osmTimestamp,
      fetchedAt: snap.fetchedAt ?? null,
      attribution: snap.attribution,
      url: snap.url,
      roads: snap.roads,
      totals: snap.totals,
      unnamedKm: snap.unnamedKm,
      counties: judete.features.map((f) => path(f) ?? ''),
      lines: snap.lines.map((l) => ({
        ref: l.ref,
        status: l.status,
        d: path({ type: 'LineString', coordinates: l.coords }) ?? '',
      })),
      official: await loadOfficialKm(),
      cnir: await loadCnir(),
      contracts: await loadContracts(),
    }
  })()
  return cache
}

export const getMotorways = createServerFn({ method: 'GET' }).handler(() => loadMotorways())
export const motorwaysQuery = queryOptions({
  queryKey: ['autostrazi'],
  queryFn: () => getMotorways(),
  staleTime: Number.POSITIVE_INFINITY,
})
