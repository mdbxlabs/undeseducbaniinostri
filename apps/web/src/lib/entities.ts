import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'
import { localityByCui } from './local-budgets'
import { isSourceActive } from './preview'
import { buyerActivity, buyerWinners, latestYearCountsByCui } from './procurement'
import { fold } from './text'

const snapshotSchema = z.object({
  sourceId: z.literal('mf-lista-entitati-publice'),
  updated: z.iso.date(),
  url: z.url(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  fetchedAt: z.string(),
  license: z.string(),
  columns: z.tuple([
    z.literal('cui'),
    z.literal('name'),
    z.literal('county'),
    z.literal('uat'),
    z.literal('parent_cui'),
    z.literal('parent_name'),
  ]),
  rows: z
    .array(
      z.tuple([
        z.string().regex(/^\d{2,10}$/),
        z.string(),
        z.string(),
        z.string().nullable(),
        z.string().nullable(),
        z.string().nullable(),
      ]),
    )
    .min(1),
})

export type Entity = {
  cui: string
  name: string
  county: string
  uat: string | null
  parentCui: string | null
  parentName: string | null
}

type Loaded = {
  meta: { updated: string; url: string; sha256: string; fetchedAt: string }
  entities: Entity[]
  haystack: string[]
  counties: string[]
}

let cache: Promise<Loaded> | undefined

/** Încărcat o singură dată pe server; lista completă nu ajunge în browser. */
function load(): Promise<Loaded> {
  cache ??= import('../data/entitati.json').then(({ default: raw }) => {
    const snap = snapshotSchema.parse(raw)
    const entities = snap.rows.map(([cui, name, county, uat, parentCui, parentName]) => ({
      cui,
      name,
      county,
      uat,
      parentCui,
      parentName,
    }))
    return {
      meta: {
        updated: snap.updated,
        url: snap.url,
        sha256: snap.sha256,
        fetchedAt: snap.fetchedAt,
      },
      entities,
      haystack: entities.map((e) => fold(`${e.name} ${e.uat ?? ''} ${e.cui}`)),
      counties: [...new Set(entities.map((e) => e.county))].sort((a, b) =>
        a.localeCompare(b, 'ro'),
      ),
    }
  })
  return cache
}

export const PAGE_SIZE = 50

// Routerul citește „4305857” din URL ca număr: îl readucem la text.
const asText = (v: unknown) => (typeof v === 'number' ? String(v) : v)

export const searchInput = z.object({
  q: z.preprocess(asText, z.string().max(120)).optional(),
  judet: z.string().max(40).optional(),
  ordonator: z.preprocess(asText, z.string().regex(/^\d{2,10}$/)).optional(),
  pagina: z.number().int().min(1).max(1000).optional(),
})
export type SearchInput = z.infer<typeof searchInput>

/** Ordonatorii cu cele mai multe instituții în subordine și numărul de instituții pe județ. */
export function overview(entities: Entity[]) {
  const parents = new Map<string, { name: string; count: number }>()
  const counties = new Map<string, number>()
  for (const e of entities) {
    counties.set(e.county, (counties.get(e.county) ?? 0) + 1)
    if (!e.parentCui || e.parentCui === e.cui) continue
    const p = parents.get(e.parentCui) ?? { name: e.parentName ?? e.parentCui, count: 0 }
    p.count += 1
    parents.set(e.parentCui, p)
  }
  const top = <T extends { count: number }>(list: T[]) =>
    list.sort((a, b) => b.count - a.count).slice(0, 10)
  return {
    parents: top([...parents.entries()].map(([cui, p]) => ({ cui, ...p }))),
    counties: top([...counties.entries()].map(([name, count]) => ({ name, count }))),
  }
}

export const searchEntities = createServerFn({ method: 'GET' })
  .validator(searchInput)
  .handler(async ({ data }) => {
    const { entities, haystack, counties, meta } = await load()
    const tokens = fold(data.q ?? '')
      .split(' ')
      .filter(Boolean)
    const parent = data.ordonator ? entities.find((e) => e.cui === data.ordonator) : undefined
    const matches: Entity[] = []
    for (let i = 0; i < entities.length; i++) {
      const e = entities[i] as Entity
      if (data.judet && e.county !== data.judet) continue
      if (data.ordonator && e.parentCui !== data.ordonator && e.cui !== data.ordonator) continue
      const h = haystack[i] as string
      if (tokens.every((t) => h.includes(t))) matches.push(e)
    }
    // Ordinea: potrivire exactă de cod fiscal, apoi alfabetic.
    const q = (data.q ?? '').trim()
    matches.sort((a, b) =>
      a.cui === q ? -1 : b.cui === q ? 1 : a.name.localeCompare(b.name, 'ro'),
    )
    const page = data.pagina ?? 1
    const source = sources.find((s) => s.id === 'mf-lista-entitati-publice')
    const ted = await latestYearCountsByCui()
    return {
      total: matches.length,
      totalAll: entities.length,
      page,
      tedYear: ted.year,
      rows: matches
        .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
        .map((e) => ({ ...e, tedNotices: ted.counts.get(e.cui) ?? 0 })),
      counties,
      overview: data.q || data.judet || data.ordonator || page > 1 ? null : overview(entities),
      parent: parent ? { cui: parent.cui, name: parent.name } : null,
      meta,
      verified: source?.status === 'activ' && source.verifiedAt !== null,
    }
  })

export const entitiesQuery = (input: SearchInput) =>
  queryOptions({
    queryKey: ['entities', input],
    queryFn: () => searchEntities({ data: input }),
    placeholderData: (prev) => prev,
  })

export const getEntity = createServerFn({ method: 'GET' })
  .validator(z.object({ cui: z.preprocess(asText, z.string().regex(/^\d{2,10}$/)) }))
  .handler(async ({ data }) => {
    const { entities, meta } = await load()
    const e = entities.find((x) => x.cui === data.cui)
    if (!e) return null
    const children = entities.filter((x) => x.parentCui === e.cui && x.cui !== e.cui)
    const [locality, procurement, winners] = await Promise.all([
      localityByCui(e.cui),
      buyerActivity(e.cui),
      buyerWinners(e.cui),
    ])
    const source = sources.find((s) => s.id === 'mf-lista-entitati-publice')
    return {
      entity: e,
      children: children.slice(0, 50),
      childrenTotal: children.length,
      locality,
      procurement,
      winners,
      meta,
      verified: source?.status === 'activ' && source.verifiedAt !== null,
    }
  })

export const entityQuery = (cui: string) =>
  queryOptions({ queryKey: ['entity', cui], queryFn: () => getEntity({ data: { cui } }) })

/** Căutare rapidă după nume sau cod fiscal (pentru căsuța de căutare din antet). */
export async function findEntities(q: string, limit: number) {
  const { entities, haystack } = await load()
  const tokens = fold(q).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const out: Entity[] = []
  for (let i = 0; i < entities.length && out.length < 400; i++) {
    if (tokens.every((t) => (haystack[i] as string).includes(t))) out.push(entities[i] as Entity)
  }
  const first = tokens[0] as string
  return out
    .sort(
      (a, b) =>
        Number(a.cui === q.trim()) * -1 - Number(b.cui === q.trim()) * -1 ||
        Number(fold(b.name).startsWith(first)) - Number(fold(a.name).startsWith(first)) ||
        a.name.localeCompare(b.name, 'ro'),
    )
    .slice(0, limit)
    .map((e) => ({ cui: e.cui, name: e.name, county: e.county }))
}

/** Instituțiile subordonate unui ordonator; doar din sursa verificată (sau în previzualizare). */
export async function subordinates(cui: string) {
  if (!isSourceActive('mf-lista-entitati-publice')) return null
  const { entities } = await load()
  const children = entities.filter((x) => x.parentCui === cui && x.cui !== cui)
  return {
    total: children.length,
    items: children.slice(0, 20).map((x) => ({ cui: x.cui, name: x.name })),
  }
}
