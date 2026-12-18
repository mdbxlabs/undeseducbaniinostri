import type { Source } from '@udbn/registry'

/**
 * Starea surselor: măsurăm când am descărcat NOI ultima dată o sursă, nu când a publicat-o
 * instituția. Pragul vine din periodicitatea declarată în registru (+ o toleranță); dacă nu
 * avem nicio dată de descărcare, starea e „necunoscut”, nu „proaspăt” și nu „întârziat”.
 */
export type Freshness = 'fresh' | 'late' | 'unknown'

/** Zile după care considerăm că o descărcare ar fi trebuit reînnoită (periodicitate + toleranță). */
export const GRACE_DAYS: Record<Source['frequency'], number> = {
  zilnic: 3,
  săptămânal: 14,
  lunar: 45,
  trimestrial: 120,
  anual: 400,
}

const DAY_MS = 86_400_000

/** Forma de plural pentru „zi”: în română „1 zi”, „5 zile”, „20 de zile”, „101 zile”, „120 de zile”. */
export function dayForm(n: number, locale: 'ro' | 'en'): 'one' | 'few' | 'many' {
  if (n === 1) return 'one'
  if (locale === 'en') return 'few'
  const r = n % 100
  return r === 0 || r >= 20 ? 'many' : 'few'
}

/** Numărul întreg de zile scurse; null dacă data e invalidă sau în viitor față de `now`. */
export function ageInDays(fetchedAt: string, now: Date): number | null {
  const t = Date.parse(fetchedAt)
  if (Number.isNaN(t)) return null
  const diff = now.getTime() - t
  return diff < 0 ? null : Math.floor(diff / DAY_MS)
}

export function classify(
  frequency: Source['frequency'],
  fetchedAt: string | null,
  now: Date,
): { state: Freshness; ageDays: number | null } {
  if (!fetchedAt) return { state: 'unknown', ageDays: null }
  const ageDays = ageInDays(fetchedAt, now)
  if (ageDays === null) return { state: 'unknown', ageDays: null }
  return { state: ageDays > GRACE_DAYS[frequency] ? 'late' : 'fresh', ageDays }
}

/**
 * Culege din instantanee cea mai recentă `fetchedAt` pentru fiecare `sourceId`.
 * O dată de descărcare se atribuie celui mai apropiat `sourceId` din părinți.
 */
export function collectFetches(snapshots: unknown[]): Map<string, string> {
  const latest = new Map<string, string>()
  const walk = (node: unknown, sourceId: string | null): void => {
    if (Array.isArray(node)) {
      for (const x of node) walk(x, sourceId)
      return
    }
    if (node === null || typeof node !== 'object') return
    const o = node as Record<string, unknown>
    const id = typeof o.sourceId === 'string' ? o.sourceId : sourceId
    if (id && typeof o.fetchedAt === 'string' && !Number.isNaN(Date.parse(o.fetchedAt))) {
      const prev = latest.get(id)
      if (!prev || Date.parse(o.fetchedAt) > Date.parse(prev)) latest.set(id, o.fetchedAt)
    }
    for (const v of Object.values(o)) if (typeof v === 'object') walk(v, id)
  }
  for (const s of snapshots) walk(s, null)
  return latest
}

export type SourceFreshness = {
  id: string
  fetchedAt: string | null
  state: Freshness
  ageDays: number | null
}

export function freshnessOf(
  sources: Pick<Source, 'id' | 'frequency'>[],
  fetches: Map<string, string>,
  now: Date,
): SourceFreshness[] {
  return sources.map((s) => {
    const fetchedAt = fetches.get(s.id) ?? null
    return { id: s.id, fetchedAt, ...classify(s.frequency, fetchedAt, now) }
  })
}
