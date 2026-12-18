import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

/**
 * Componența Camerei Deputaților, citită de ETL-ul `cdep` din listele oficiale de pe cdep.ro.
 * Numărul de membri al fiecărui grup e cel oficial; ETL-ul a verificat că lista nominală îl
 * confirmă. Mandatele nu se deduc din voturi.
 */
const circumscription = z.object({ number: z.number().int(), name: z.string() }).nullable()
const deputy = z.object({
  id: z.string(),
  name: z.string(),
  circumscription,
  groupId: z.string(),
  groupNote: z.string().nullable(),
  since: z.iso.date().nullable(),
})
const ended = z.object({
  id: z.string(),
  name: z.string(),
  circumscription,
  groupId: z.string(),
  groupNote: z.string().nullable(),
  until: z.iso.date().nullable(),
})
const group = z.object({
  id: z.string(),
  name: z.string(),
  members: z.number().int().nonnegative(),
  listed: z.number().int().nonnegative(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('cdep-componenta'),
  url: z.string(),
  fetchedAt: z.iso.datetime({ offset: true }),
  legislature: z.string(),
  seats: z.number().int().positive(),
  groups: z.array(group).min(1),
  deputies: z.array(deputy).min(1),
  ended: z.array(ended),
})

/** Neafiliații (id 0) la sfârșit; restul după numărul oficial de membri, apoi după nume. */
export function orderGroups<T extends { id: string; members: number; name: string }>(
  groups: T[],
): T[] {
  return [...groups].sort((a, b) => {
    if ((a.id === '0') !== (b.id === '0')) return a.id === '0' ? 1 : -1
    return b.members - a.members || a.name.localeCompare(b.name, 'ro')
  })
}

export async function loadCdep() {
  const snap = snapshotSchema.parse((await import('../data/cdep.json')).default)
  const s = sources.find((x) => x.id === 'cdep-componenta')
  const groups = orderGroups(snap.groups).map((g) => ({
    ...g,
    deputies: snap.deputies
      .filter((d) => d.groupId === g.id)
      .sort((a, b) => a.name.localeCompare(b.name, 'ro')),
  }))
  return {
    verified: s?.status === 'activ' && s.verifiedAt !== null,
    fetchedAt: snap.fetchedAt,
    legislature: snap.legislature,
    seats: snap.seats,
    groups,
    ended: [...snap.ended].sort((a, b) => (b.until ?? '').localeCompare(a.until ?? '')),
    groupName: Object.fromEntries(snap.groups.map((g) => [g.id, g.name])),
  }
}
export type CdepView = Awaited<ReturnType<typeof loadCdep>>

export const getCdep = createServerFn({ method: 'GET' }).handler(() => loadCdep())
export const cdepQuery = queryOptions({ queryKey: ['cdep'], queryFn: () => getCdep() })
