import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import type { FeatureCollection, Geometry } from 'geojson'
import { z } from 'zod'
import { snapshot } from './snapshot'

export type UatProps = { siruta: string; name: string; county: string }
type Geo = FeatureCollection<Geometry, UatProps> & { attribution: string }

const load = snapshot('comune.geo.json', (raw) => raw as Geo)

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
