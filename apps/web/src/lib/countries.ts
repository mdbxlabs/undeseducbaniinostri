import { m } from '../paraglide/messages.js'

/** Statele membre UE în afară de România, cu codurile Eurostat (Grecia = EL). */
export const EU_MEMBERS = [
  'AT',
  'BE',
  'BG',
  'CY',
  'CZ',
  'DE',
  'DK',
  'EE',
  'EL',
  'ES',
  'FI',
  'FR',
  'HR',
  'HU',
  'IE',
  'IT',
  'LT',
  'LU',
  'LV',
  'MT',
  'NL',
  'PL',
  'PT',
  'SE',
  'SI',
  'SK',
] as const
export type Member = (typeof EU_MEMBERS)[number]

export const EU_AGG = 'EU27_2020'
/** Mai mult de trei linii de comparație nu se mai pot citi într-o singură nuanță. */
export const MAX_COMPARE = 3
const DASHES = ['2 3', '8 3 2 3', '1 3'] as const

const names: Record<Member, () => string> = {
  AT: m.tara_AT,
  BE: m.tara_BE,
  BG: m.tara_BG,
  CY: m.tara_CY,
  CZ: m.tara_CZ,
  DE: m.tara_DE,
  DK: m.tara_DK,
  EE: m.tara_EE,
  EL: m.tara_EL,
  ES: m.tara_ES,
  FI: m.tara_FI,
  FR: m.tara_FR,
  HR: m.tara_HR,
  HU: m.tara_HU,
  IE: m.tara_IE,
  IT: m.tara_IT,
  LT: m.tara_LT,
  LU: m.tara_LU,
  LV: m.tara_LV,
  MT: m.tara_MT,
  NL: m.tara_NL,
  PL: m.tara_PL,
  PT: m.tara_PT,
  SE: m.tara_SE,
  SI: m.tara_SI,
  SK: m.tara_SK,
}

export function isMember(g: string): g is Member {
  return (EU_MEMBERS as readonly string[]).includes(g)
}

export function countryName(g: Member): string {
  return names[g]()
}

/** Parametrul `tari` din adresă („IT,PL”): doar membri UE, fără dubluri, cel mult MAX_COMPARE. */
export function parseCountries(raw: unknown): Member[] {
  if (typeof raw !== 'string') return []
  const out: Member[] = []
  for (const part of raw.split(',')) {
    const g = part.trim().toUpperCase()
    if (isMember(g) && !out.includes(g)) out.push(g)
    if (out.length === MAX_COMPARE) break
  }
  return out
}

export function serializeCountries(list: readonly Member[]): string | undefined {
  return list.length ? list.join(',') : undefined
}

/** Seriile de comparație: media UE mereu, apoi țările alese, fiecare cu propria linie punctată. */
export function compareSeries(selected: readonly Member[]) {
  return [
    { geo: EU_AGG as string, label: () => m.debt_eu(), dash: '6 4' },
    ...selected.map((g, i) => ({ geo: g as string, label: () => countryName(g), dash: DASHES[i] })),
  ]
}

/** Țările membre care au cel puțin o valoare în setul de date. */
export function availableMembers(geos: Iterable<string>): Member[] {
  const set = new Set(geos)
  return EU_MEMBERS.filter((g) => set.has(g))
}
