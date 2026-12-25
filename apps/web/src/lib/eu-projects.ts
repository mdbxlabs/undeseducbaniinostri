import { z } from 'zod'
import { isSourceActive } from './preview'

const money = z.string().regex(/^-?\d+(\.\d+)?$/)
const snapshotSchema = z.object({
  sourceId: z.literal('kohesio-ro'),
  url: z.url(),
  fetchedAt: z.string(),
  currency: z.literal('EUR'),
  total: z.number().int(),
  located: z.number().int(),
  several: z.number().int(),
  byUat: z.record(
    z.string(),
    z.object({
      count: z.number().int(),
      eu: money.nullable(),
      top: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          eu: money.nullable(),
          fund: z.string().nullable(),
          start: z.string().nullable(),
        }),
      ),
    }),
  ),
})

let cache: Promise<z.infer<typeof snapshotSchema>> | undefined
const load = () => {
  cache ??= import('../data/proiecte-ue.json').then(({ default: raw }) => snapshotSchema.parse(raw))
  return cache
}

/** Proiectele de coeziune declarate în localitate; `null` dacă sursa nu e verificată. */
export async function euProjects(key: string) {
  if (!isSourceActive('kohesio-ro')) return null
  const snap = await load()
  const uat = snap.byUat[key]
  return uat ? { ...uat, url: snap.url } : null
}
