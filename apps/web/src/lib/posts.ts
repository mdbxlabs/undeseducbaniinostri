import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const count = z.number().int().nonnegative()
const month = z.object({
  month: z.string().regex(/^\d{4}-\d{2}$/),
  total: count,
  central: count,
  local: count,
})
const snapshotSchema = z.object({
  sourceId: z.literal('mf-posturi'),
  url: z.url(),
  fetchedAt: z.string(),
  months: z.array(month).min(1),
  institutions: z.array(z.object({ name: z.string(), posts: count })),
})
export type Posts = z.infer<typeof snapshotSchema>

const read = snapshot('posturi.json', (raw) => snapshotSchema.parse(raw))

export async function loadPosts() {
  const data = await read()
  return { data, verified: isSourceActive('mf-posturi') }
}

export const getPosts = createServerFn({ method: 'GET' }).handler(() => loadPosts())
export const postsQuery = queryOptions({ queryKey: ['posts'], queryFn: () => getPosts() })

/** Ultima lună și diferența față de aceeași lună a anului trecut (lipsă dacă nu e publicată). */
export function yearChange(months: Posts['months']) {
  const last = months.at(-1)
  if (!last) return null
  const [y, mm] = last.month.split('-')
  const before = months.find((x) => x.month === `${Number(y) - 1}-${mm}`)
  return { last, before, diff: before ? last.total - before.total : undefined }
}
