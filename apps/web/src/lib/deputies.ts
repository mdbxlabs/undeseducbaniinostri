import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { loadCdep } from './cdep'
import { OPTIONS, type Option, officialVoteUrl } from './cdep-voturi'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'
import { fold } from './text'

/**
 * Fișa unui deputat: mandatul (componența oficială a Camerei) și totalurile voturilor
 * electronice (`cdep-voturi`). Ambele surse folosesc același identificator oficial (`idm`).
 *
 * Lipsa unui deputat de pe lista nominală a unui vot nu e o absență declarată: Camera nu
 * publică motivul (concediu, delegație, alt vot). Fișa spune doar de câte ori apare pe listă,
 * din voturile ținute cât a avut mandat.
 */

const counts = z.object({
  da: z.number().int().nonnegative(),
  nu: z.number().int().nonnegative(),
  ab: z.number().int().nonnegative(),
  nevot: z.number().int().nonnegative(),
})
const votesSchema = z.object({
  sourceId: z.literal('cdep-voturi'),
  fetchedAt: z.iso.datetime({ offset: true }),
  votes: z
    .array(
      z.object({
        id: z.string(),
        at: z.string(),
        subject: z.string(),
        cast: z.string().optional(),
      }),
    )
    .min(1),
  deputies: z
    .array(
      counts.extend({ id: z.string(), name: z.string(), group: z.string(), listed: z.number() }),
    )
    .min(1),
})

export type DeputyHit = { id: string; name: string; group: string; circumscription: string | null }

type Person = {
  id: string
  name: string
  groupId: string
  groupName: string
  circumscription: { number: number; name: string } | null
  since: string | null
  until: string | null
  inOffice: boolean
}

type Loaded = {
  people: Person[]
  text: string[]
  votes: z.infer<typeof votesSchema>
  legislature: string
  cdepFetchedAt: string
}

const readVotes = snapshot('cdep-voturi.json', (raw) => votesSchema.parse(raw))

function build(cdep: Awaited<ReturnType<typeof loadCdep>>, votes: z.infer<typeof votesSchema>) {
  const people: Person[] = []
  for (const g of cdep.groups) {
    for (const d of g.deputies) {
      people.push({
        id: d.id,
        name: d.name,
        groupId: g.id,
        groupName: g.name,
        circumscription: d.circumscription,
        since: d.since,
        until: null,
        inOffice: true,
      })
    }
  }
  const groupName = new Map(cdep.groups.map((g) => [g.id, g.name]))
  for (const d of cdep.ended) {
    people.push({
      id: d.id,
      name: d.name,
      groupId: d.groupId,
      groupName: groupName.get(d.groupId) ?? '',
      circumscription: d.circumscription,
      since: null,
      until: d.until,
      inOffice: false,
    })
  }
  return {
    people,
    text: people.map((p) => fold(`${p.name} ${p.circumscription?.name ?? ''}`)),
    votes,
    legislature: cdep.legislature,
    cdepFetchedAt: cdep.fetchedAt,
  }
}

// Recalculat numai când unul dintre cele două instantanee s-a schimbat.
let cache: { cdep: unknown; votes: unknown; value: Loaded } | undefined
async function load(): Promise<Loaded> {
  const [cdep, votes] = await Promise.all([loadCdep(), readVotes()])
  if (cache?.cdep !== cdep || cache.votes !== votes) {
    cache = { cdep, votes, value: build(cdep, votes) }
  }
  return cache.value
}

/** Deputații (în funcție sau nu) al căror nume sau circumscripție conține textul căutat. */
export async function findDeputies(q: string, limit: number, preview = false) {
  if (!isSourceActive('cdep-componenta') && !preview) return []
  const l = await load()
  const tokens = fold(q).split(' ').filter(Boolean)
  if (tokens.length === 0) return []
  const out: DeputyHit[] = []
  for (let i = 0; i < l.people.length; i++) {
    if (!tokens.every((t) => (l.text[i] as string).includes(t))) continue
    const p = l.people[i] as Person
    out.push({
      id: p.id,
      name: p.name,
      group: p.groupName,
      circumscription: p.circumscription?.name ?? null,
    })
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'ro')).slice(0, limit)
}

/** Voturile ținute în perioada mandatului (capetele incluse); `since` lipsă = de la început. */
export function votesInMandate(
  votes: readonly { at: string }[],
  since: string | null,
  until: string | null,
): number {
  let n = 0
  for (const v of votes) {
    const day = v.at.slice(0, 10)
    if (since && day < since) continue
    if (until && day > until) continue
    n++
  }
  return n
}

export async function loadDeputy(id: string) {
  const l = await load()
  const p = l.people.find((x) => x.id === id)
  if (!p) return null
  const t = l.votes.deputies.find((d) => d.id === id)
  const held = votesInMandate(l.votes.votes, p.since, p.until)
  const options = t
    ? OPTIONS.map((o: Option) => ({ option: o, count: t[o] }))
    : OPTIONS.map((o: Option) => ({ option: o, count: 0 }))
  return {
    id: p.id,
    name: p.name,
    group: p.groupName,
    groupInVotes: t?.group ?? null,
    circumscription: p.circumscription,
    since: p.since,
    until: p.until,
    inOffice: p.inOffice,
    legislature: l.legislature,
    listed: t?.listed ?? 0,
    held,
    options,
    firstVote: l.votes.votes[0]?.at.slice(0, 10) ?? null,
    lastVote: l.votes.votes.at(-1)?.at.slice(0, 10) ?? null,
    officialUrl: `https://www.cdep.ro/ords/pls/parlam/structura2015.mp?idm=${p.id}&cam=2&leg=${l.legislature}`,
    sampleVoteUrl: l.votes.votes.at(-1)
      ? officialVoteUrl((l.votes.votes.at(-1) as { id: string }).id)
      : null,
    verified: isSourceActive('cdep-componenta') && isSourceActive('cdep-voturi'),
    fetchedAt: { composition: l.cdepFetchedAt, votes: l.votes.fetchedAt },
  }
}

export type DeputyView = NonNullable<Awaited<ReturnType<typeof loadDeputy>>>

export const getDeputy = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().regex(/^\d{1,6}$/) }))
  .handler(({ data }) => loadDeputy(data.id))

export const deputyQuery = (id: string) =>
  queryOptions({ queryKey: ['deputat', id], queryFn: () => getDeputy({ data: { id } }) })

export const VOTES_SHOWN = 30
const LETTER: Record<string, Option> = { d: 'da', n: 'nu', a: 'ab', '-': 'nevot' }

/** Voturile la care deputatul apare pe listă, cele mai noi întâi, filtrate după subiect. */
export function votesOf(
  votes: readonly { id: string; at: string; subject: string; cast?: string | undefined }[],
  id: string,
  q: string,
) {
  const i = Number(id) - 1
  const tokens = fold(q).split(' ').filter(Boolean)
  const found = [...votes]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .flatMap((v) => {
      const option = LETTER[v.cast?.[i] ?? '']
      if (!option) return []
      const text = fold(v.subject)
      if (!tokens.every((t) => text.includes(t))) return []
      return [{ id: v.id, at: v.at, subject: v.subject, option, url: officialVoteUrl(v.id) }]
    })
  return { total: found.length, rows: found.slice(0, VOTES_SHOWN) }
}

export const getDeputyVotes = createServerFn({ method: 'GET' })
  .validator(z.object({ id: z.string().regex(/^\d{1,6}$/), q: z.string().max(80) }))
  .handler(async ({ data }) => votesOf((await readVotes()).votes, data.id, data.q))

export const deputyVotesQuery = (id: string, q: string) =>
  queryOptions({
    queryKey: ['deputat-voturi', id, q],
    queryFn: () => getDeputyVotes({ data: { id, q } }),
    placeholderData: (prev) => prev,
  })
