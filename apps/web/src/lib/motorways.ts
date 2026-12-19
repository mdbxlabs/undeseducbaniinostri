import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { z } from 'zod'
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
export type Kind = (typeof KINDS)[number]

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
}

// Instantaneul ajunge pe main abia după publicare: până atunci pagina spune că lipsește.
const files = import.meta.glob('../data/autostrazi.json', { import: 'default' })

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
