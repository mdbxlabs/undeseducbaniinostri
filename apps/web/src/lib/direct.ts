import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { optionalSnapshot } from './snapshot'

const money = z.string().regex(/^-?\d+(\.\d+)?$/)
const group = z.object({ nume: z.string(), numar: z.number().int(), valoare: money })
const party = group.extend({ cui: z.string() })
const purchase = z.object({
  numeAutoritate: z.string(),
  numeCastigator: z.string().nullable(),
  cpv: z.string(),
  data: z.string(),
  numar: z.string(),
  valoare: money,
})
const snapshotSchema = z.object({
  sourceId: z.literal('anap-achizitii-directe'),
  url: z.url(),
  fetchedAt: z.string(),
  year: z.string(),
  count: z.number().int(),
  total: money,
  files: z.array(z.object({ trimestru: z.number().int() })),
  quarters: z.record(z.string(), z.array(group.omit({ nume: true }).extend({ tip: z.string() }))),
  authorities: z.array(party),
  authorityCount: z.number().int(),
  winners: z.array(party),
  winnerCount: z.number().int(),
  categories: z.array(group.extend({ cpv: z.string() })),
  largest: z.array(purchase),
  implausibleThreshold: money,
  implausibleCount: z.number().int(),
})

const read = optionalSnapshot('achizitii-directe.json', (raw) => snapshotSchema.parse(raw))

export const ROWS = 25
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ro')

export async function loadDirect(q = '') {
  const snap = await read()
  if (!snap) return null
  const needle = fold(q.trim())
  const match = (r: { nume: string; cui: string }) =>
    !needle || fold(r.nume).includes(needle) || r.cui === needle
  return {
    ...snap,
    verified: isSourceActive('anap-achizitii-directe'),
    authorities: snap.authorities.filter(match).slice(0, ROWS),
    winners: snap.winners.filter(match).slice(0, ROWS),
    categories: snap.categories.slice(0, 10),
    largest: snap.largest.slice(0, 10),
  }
}

export const getDirect = createServerFn({ method: 'GET' })
  .validator(z.object({ q: z.string().max(80) }))
  .handler(({ data }) => loadDirect(data.q))

export const directQuery = (q: string) =>
  queryOptions({ queryKey: ['direct', q], queryFn: () => getDirect({ data: { q } }) })
