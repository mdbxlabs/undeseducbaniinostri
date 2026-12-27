import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

/** Rezultatele alegerilor (Rezultate Vot, din datele oficiale AEP), național, județ, UAT. */
const counts = z.object({
  eligible: z.number().int(),
  present: z.number().int(),
  valid: z.number().int(),
  null: z.number().int(),
  votes: z.array(z.number().int()),
  other: z.number().int(),
})
const election = z.object({
  id: z.number().int(),
  slug: z.string(),
  title: z.string(),
  type: z.string(),
  parties: z.array(z.string()),
  national: counts,
  nationalAll: z.record(z.string(), z.number().int()),
  counties: z.record(z.string(), counts.extend({ code: z.number().int() })),
  uats: z.record(z.string(), counts),
  diaspora: z
    .object({
      total: counts,
      countries: z.record(z.string(), counts.extend({ name: z.string() })),
    })
    .optional(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('rezultatevot'),
  fetchedAt: z.string(),
  elections: z.array(election).min(1),
})
type Election = z.infer<typeof election>
type Counts = z.infer<typeof counts>

const load = snapshot('alegeri.json', (raw) => snapshotSchema.parse(raw))

/** Procent cu o zecimală, din numere întregi (fără float în rezultat). */
export function share(part: number, whole: number): string | null {
  if (whole <= 0) return null
  const tenths = Math.round((part * 1000) / whole)
  return `${Math.floor(tenths / 10)}.${tenths % 10}`
}

function partyShare(c: Counts, i: number) {
  return share(c.votes[i] ?? 0, c.valid)
}

export const electionsInput = z.object({
  alegere: z.string().max(80).optional(),
  partid: z.string().max(60).optional(),
  judet: z.string().max(40).optional(),
})
export type ElectionsInput = z.infer<typeof electionsInput>

function leaderOf(r: Counts, parties: string[]): string | null {
  const best = r.votes.reduce((bi, v, i, arr) => (v > (arr[bi] ?? 0) ? i : bi), 0)
  return parties[best] ?? null
}

/** Diaspora: totalul pe formațiuni și primele țări după numărul de votanți. */
function diasporaView(d: NonNullable<Election['diaspora']>, parties: string[], pi: number) {
  return {
    present: d.total.present,
    parties: parties
      .map((name, i) => ({ name, share: partyShare(d.total, i), votes: d.total.votes[i] ?? 0 }))
      .sort((a, b) => b.votes - a.votes),
    countries: Object.entries(d.countries)
      .sort(([, a], [, b]) => b.present - a.present)
      .slice(0, 20)
      .map(([code, c]) => ({
        code,
        name: c.name,
        present: c.present,
        leader: leaderOf(c, parties),
        share: partyShare(c, pi),
      })),
  }
}

export const getElections = createServerFn({ method: 'GET' })
  .validator(electionsInput)
  .handler(async ({ data }) => {
    const snap = await load()
    const e: Election =
      snap.elections.find((x) => x.slug === data.alegere) ?? (snap.elections[0] as Election)
    const pi = Math.max(0, data.partid ? e.parties.indexOf(data.partid) : 0)
    const party = e.parties[pi] as string
    const national = [...Object.entries(e.nationalAll)]
      .sort((a, b) => b[1] - a[1])
      .map(([name, votes]) => ({ name, votes, share: share(votes, e.national.valid) }))
    const byCounty = Object.fromEntries(
      Object.entries(e.counties).map(([c, r]) => [c, partyShare(r, pi)]),
    )
    // Formațiunea pe primul loc în fiecare județ (dintre cele păstrate pe UAT).
    const leaders = Object.fromEntries(
      Object.entries(e.counties).map(([c, r]) => {
        return [c, leaderOf(r, e.parties)]
      }),
    )
    const bySiruta: Record<string, string | null> = {}
    if (data.judet) {
      for (const [sir, r] of Object.entries(e.uats)) bySiruta[sir] = partyShare(r, pi)
    }
    return {
      elections: snap.elections.map((x) => ({ slug: x.slug, title: x.title, type: x.type })),
      election: { slug: e.slug, title: e.title, type: e.type },
      parties: e.parties,
      party,
      turnout: share(e.national.present, e.national.eligible),
      totals: {
        eligible: e.national.eligible,
        present: e.national.present,
        valid: e.national.valid,
      },
      national,
      byCounty,
      leaders,
      diaspora: e.diaspora ? diasporaView(e.diaspora, e.parties, pi) : null,
      bySiruta,
      fetchedAt: snap.fetchedAt,
      verified: isSourceActive('rezultatevot'),
    }
  })

export const electionsQuery = (input: ElectionsInput) =>
  queryOptions({
    queryKey: ['elections', input],
    queryFn: () => getElections({ data: input }),
    placeholderData: (prev) => prev,
  })

/** Rezultatele dintr-o localitate (după SIRUTA), pentru fișa localității. */
export async function localityResults(siruta: string) {
  const snap = await load()
  return snap.elections
    .filter((e) => e.uats[siruta])
    .map((e) => {
      const r = e.uats[siruta] as Counts
      return {
        slug: e.slug,
        title: e.title,
        type: e.type,
        turnout: share(r.present, r.eligible),
        parties: e.parties
          .map((p, i) => ({ name: p, share: partyShare(r, i), votes: r.votes[i] ?? 0 }))
          .sort((a, b) => b.votes - a.votes),
      }
    })
}
