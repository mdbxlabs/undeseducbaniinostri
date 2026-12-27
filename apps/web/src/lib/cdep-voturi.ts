import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

/**
 * Voturile electronice ale Camerei Deputaților, citite de ETL-ul `cdep-voturi` din paginile
 * oficiale. Un deputat care lipsește din lista unui vot nu e declarat absent; votul fiecărui
 * deputat la fiecare vot nu se păstrează, doar totalurile. Nu se trimit în pagină toate cele
 * peste o mie de voturi, ci totalurile și ultimele voturi.
 */
export const OPTIONS = ['da', 'nu', 'ab', 'nevot'] as const
export type Option = (typeof OPTIONS)[number]

const counts = z.object({
  da: z.number().int().nonnegative(),
  nu: z.number().int().nonnegative(),
  ab: z.number().int().nonnegative(),
  nevot: z.number().int().nonnegative(),
})
const vote = counts.extend({
  id: z.string(),
  at: z.string(),
  subject: z.string(),
  present: z.number().int().nonnegative(),
  joint: z.boolean(),
  deputiesPresent: z.number().int().nonnegative(),
  groups: z.record(z.string(), counts),
})
const deputy = counts.extend({
  id: z.string(),
  name: z.string(),
  group: z.string(),
  listed: z.number().int().nonnegative(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('cdep-voturi'),
  fetchedAt: z.iso.datetime({ offset: true }),
  since: z.iso.date(),
  lastId: z.number().int().nullable(),
  votes: z.array(vote).min(1),
  deputies: z.array(deputy).min(1),
  skippedIds: z.array(z.number().int()),
  rejected: z.array(z.object({ id: z.string(), motiv: z.string() })),
})

/** Pagina oficială a unui vot: de acolo se verifică orice cifră. */
export const officialVoteUrl = (id: string) =>
  `https://www.cdep.ro/ords/pls/steno/evot2015.nominal?idv=${id}&idl=1`

const RECENT = 25

export type GroupTotals = { name: string } & Record<Option, number> & { total: number }

/** Neafiliații la sfârșit; restul după numărul de voturi exprimate, apoi după nume. */
export function orderGroupTotals(groups: GroupTotals[]): GroupTotals[] {
  return [...groups].sort((a, b) => {
    if ((a.name === 'Neafiliati') !== (b.name === 'Neafiliati'))
      return a.name === 'Neafiliati' ? 1 : -1
    return b.total - a.total || a.name.localeCompare(b.name, 'ro')
  })
}

/**
 * Totaluri pe grup, doar din voturile Camerei: în ședințele comune celulele grupurilor
 * includ și senatorii, iar cifrele lor nu se amestecă cu ale deputaților.
 */
export function groupTotals(votes: readonly z.infer<typeof vote>[]): GroupTotals[] {
  const m = new Map<string, GroupTotals>()
  for (const v of votes) {
    if (v.joint) continue
    for (const [name, c] of Object.entries(v.groups)) {
      const g = m.get(name) ?? { name, da: 0, nu: 0, ab: 0, nevot: 0, total: 0 }
      for (const o of OPTIONS) {
        g[o] += c[o]
        g.total += c[o]
      }
      m.set(name, g)
    }
  }
  return orderGroupTotals([...m.values()])
}

/**
 * Unitatea la vot: din voturile exprimate (pentru, contra, abținere) de membrii unui grup,
 * ponderea celor care au urmat opțiunea cea mai aleasă în grup, la fiecare vot al Camerei.
 * Cei care nu au votat nu intră; neafiliații nu formează un grup.
 */
export function cohesion(votes: readonly z.infer<typeof vote>[]) {
  const m = new Map<string, { majority: number; cast: number; votes: number }>()
  for (const v of votes) {
    if (v.joint) continue
    for (const [name, c] of Object.entries(v.groups)) {
      const cast = c.da + c.nu + c.ab
      if (name === 'Neafiliati' || cast === 0) continue
      const g = m.get(name) ?? { majority: 0, cast: 0, votes: 0 }
      g.majority += Math.max(c.da, c.nu, c.ab)
      g.cast += cast
      g.votes += 1
      m.set(name, g)
    }
  }
  return [...m.entries()]
    .map(([name, g]) => ({ name, ...g }))
    .sort((a, b) => b.majority / b.cast - a.majority / a.cast)
}

/** Numărul de voturi electronice pe lună („2026-03”), în ordine. */
export function votesByMonth(votes: readonly { at: string }[]) {
  const m = new Map<string, number>()
  for (const v of votes) m.set(v.at.slice(0, 7), (m.get(v.at.slice(0, 7)) ?? 0) + 1)
  return [...m.entries()]
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => a.month.localeCompare(b.month))
}

export const loadVoturi = snapshot('cdep-voturi.json', (raw) => {
  const snap = snapshotSchema.parse(raw)
  const votes = [...snap.votes].sort((a, b) => Number(b.id) - Number(a.id))
  const dates = votes.map((v) => v.at.slice(0, 10)).sort()
  return {
    verified: isSourceActive('cdep-voturi'),
    fetchedAt: snap.fetchedAt,
    since: snap.since,
    count: votes.length,
    joint: votes.filter((v) => v.joint).length,
    first: dates[0] as string,
    last: dates.at(-1) as string,
    rejected: snap.rejected.length,
    groups: groupTotals(votes),
    cohesion: cohesion(votes),
    months: votesByMonth(votes),
    deputies: [...snap.deputies].sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    recent: votes.slice(0, RECENT).map(({ groups: _g, ...v }) => v),
  }
})

export const getVoturi = createServerFn({ method: 'GET' }).handler(() => loadVoturi())
export const voturiQuery = queryOptions({ queryKey: ['voturi'], queryFn: () => getVoturi() })

/** Procent cu o zecimală, din numere întregi (fără virgulă mobilă în cifrele afișate). */
export function share(part: number, whole: number): number | null {
  if (whole <= 0) return null
  return Math.round((part * 1000) / whole) / 10
}

/** Fără diacritice și fără majuscule, pentru căutare. */
export function fold(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('ro')
}
