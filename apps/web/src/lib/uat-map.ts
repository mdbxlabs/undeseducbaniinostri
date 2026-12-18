import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import type { FeatureCollection, Geometry } from 'geojson'
import { z } from 'zod'

export type UatProps = { siruta: string; name: string; county: string }
type Geo = FeatureCollection<Geometry, UatProps> & { attribution: string }

let cache: Promise<Geo> | undefined
/** Toate contururile stau pe server; browserul primește doar județul cerut. */
function load(): Promise<Geo> {
  cache ??= import('../data/comune.geo.json').then(({ default: raw }) => raw as unknown as Geo)
  return cache
}

export const getUatShapes = createServerFn({ method: 'GET' })
  .validator(z.object({ judet: z.string().max(40) }))
  .handler(async ({ data }) => {
    const geo = await load()
    return {
      type: 'FeatureCollection' as const,
      attribution: geo.attribution,
      features: geo.features.filter((f) => f.properties.county === data.judet),
    }
  })

/** Toată țara (pentru nivelul „localități”); fișierul are ~2 MB. */
export const getAllUatShapes = createServerFn({ method: 'GET' }).handler(async () => {
  const geo = await load()
  return {
    type: 'FeatureCollection' as const,
    attribution: geo.attribution,
    features: geo.features,
  }
})

export const allUatShapesQuery = queryOptions({
  queryKey: ['uat-shapes-all'],
  queryFn: () => getAllUatShapes(),
  staleTime: Number.POSITIVE_INFINITY,
})

export const uatShapesQuery = (judet: string) =>
  queryOptions({
    queryKey: ['uat-shapes', judet],
    queryFn: () => getUatShapes({ data: { judet } }),
    staleTime: Number.POSITIVE_INFINITY,
  })
