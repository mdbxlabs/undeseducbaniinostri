import { z } from 'zod'
import { isSourceActive } from './preview'

const money = z.string().regex(/^-?\d+(\.\d+)?$/)
const snapshotSchema = z.object({
  sourceId: z.literal('mdlpa-plati-pnrr'),
  unit: z.literal('lei'),
  url: z.url(),
  fetchedAt: z.string(),
  from: z.iso.date(),
  to: z.iso.date(),
  files: z.number().int(),
  rejected: z.number().int(),
  noTotal: z.number().int(),
  byEntity: z.record(
    z.string(),
    z.object({
      total: money,
      count: z.number().int(),
      recent: z.array(
        z.object({ key: z.string(), date: z.iso.date(), component: z.string(), amount: money }),
      ),
    }),
  ),
})

let cache: Promise<z.infer<typeof snapshotSchema>> | undefined
const load = () => {
  cache ??= import('../data/plati-pnrr.json').then(({ default: raw }) => snapshotSchema.parse(raw))
  return cache
}

/** Plățile PNRR către o primărie sau un consiliu județean; `null` dacă sursa nu e verificată. */
export async function pnrrPayments(id: string) {
  if (!isSourceActive('mdlpa-plati-pnrr')) return null
  const s = await load()
  const e = s.byEntity[id]
  const { url, from, to, files, rejected, noTotal } = s
  if (!e) return null
  // Două plăți identice în aceeași zi sunt posibile: cheia rândului primește și poziția.
  const recent = e.recent.map((r, i) => ({ ...r, key: `${r.key}|${i}` }))
  return { ...e, recent, url, from, to, files, rejected, noTotal }
}
