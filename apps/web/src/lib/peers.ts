import { compareDecimal, divRound, toBani } from './money'

/**
 * Comparația cu localități similare: calcule exacte pe text zecimal, fără scor și fără
 * verdict. Localitatea aleasă nu intră niciodată în propriul grup de comparație.
 */
export type Candidate = { id: string; population: number }

/** Cei mai apropiați k vecini după populație (raport, nu diferență), la egalitate după id. */
export function nearestByPopulation(
  target: { id: string; population: number },
  candidates: Candidate[],
  k: number,
): Candidate[] {
  // Distanța = raportul max/min dintre populații, comparat exact cu numere întregi (BigInt),
  // fără logaritm: la egalitate exactă decide id-ul, la fel în orice mediu.
  const t = BigInt(target.population)
  const ratio = (c: Candidate) => {
    const p = BigInt(c.population)
    return p > t ? { hi: p, lo: t } : { hi: t, lo: p }
  }
  const byRatio = (a: Candidate, b: Candidate) => {
    const ra = ratio(a)
    const rb = ratio(b)
    const left = ra.hi * rb.lo
    const right = rb.hi * ra.lo
    return left < right ? -1 : left > right ? 1 : 0
  }
  return candidates
    .filter((c) => c.id !== target.id && c.population > 0)
    .sort((a, b) => byRatio(a, b) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, k)
}

const byValue = (a: string, b: string) => compareDecimal(a, b)

/** Valoarea de rang cel mai apropiat (nearest-rank) dintr-o listă sortată: un număr real din grup. */
function nearestRank(sorted: string[], p: number): string | null {
  if (sorted.length === 0) return null
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil(p * sorted.length) - 1))
  return sorted[idx] as string
}

/** Mediana exactă: la număr par, media celor două valori din mijloc, rotunjită la `digits` zecimale (0 sau 1). */
function exactMedian(sorted: string[], digits: 0 | 1): string | null {
  if (sorted.length === 0) return null
  const mid = Math.floor(sorted.length / 2)
  const hi = toBani(sorted[mid] as string)
  const bani = sorted.length % 2 === 1 ? hi : divRound(hi + toBani(sorted[mid - 1] as string), 2n)
  const scaled = divRound(bani, digits === 0 ? 100n : 10n)
  const neg = scaled < 0n
  const abs = neg ? -scaled : scaled
  const text = digits === 0 ? abs.toString() : `${abs / 10n}.${abs % 10n}`
  return `${neg ? '-' : ''}${text}`
}

export type Summary = {
  /** câte localități din grup au valoare */
  n: number
  /** câte nu au valoare (lipsa nu e zero și nu intră în statistici) */
  missing: number
  median: string | null
  p25: string | null
  p75: string | null
  below: number
  equal: number
  above: number
}

export function summarize(
  value: string | null,
  peerValues: (string | null)[],
  digits: 0 | 1,
  /** sub acest număr de valori nu afișăm mediană și sferturi (prea puține ca să spună ceva) */
  minN = 1,
): Summary {
  const have = peerValues.filter((v): v is string => v !== null).sort(byValue)
  const enough = have.length >= minN
  const cmp = (v: string) => (value === null ? null : compareDecimal(v, value))
  return {
    n: have.length,
    missing: peerValues.length - have.length,
    median: enough ? exactMedian(have, digits) : null,
    p25: enough ? nearestRank(have, 0.25) : null,
    p75: enough ? nearestRank(have, 0.75) : null,
    below: value === null ? 0 : have.filter((v) => (cmp(v) as number) < 0).length,
    equal: value === null ? 0 : have.filter((v) => cmp(v) === 0).length,
    above: value === null ? 0 : have.filter((v) => (cmp(v) as number) > 0).length,
  }
}

/**
 * Indicele față de mediană (mediana = 100), cu o zecimală, calculat exact pe cifre.
 * Null dacă lipsește valoarea, mediana sau mediana nu e pozitivă (indicele n-ar avea sens).
 */
export function indexToMedian(value: string | null, median: string | null): string | null {
  if (value === null || median === null) return null
  const scale = (v: string) => {
    const neg = v.startsWith('-')
    const [i = '0', f = ''] = (neg ? v.slice(1) : v).split('.')
    const n = BigInt(i + f.padEnd(6, '0').slice(0, 6))
    return neg ? -n : n
  }
  const med = scale(median)
  if (med <= 0n) return null
  const tenths = (scale(value) * 2000n) / med // de două ori indicele în zecimi, pentru rotunjire
  const rounded = tenths >= 0n ? (tenths + 1n) / 2n : (tenths - 1n) / 2n
  const neg = rounded < 0n
  const abs = neg ? -rounded : rounded
  return `${neg ? '-' : ''}${abs / 10n}.${abs % 10n}`
}

export type Band = 'mult-mai-mic' | 'mai-mic' | 'in-linie' | 'mai-mare' | 'mult-mai-mare'

/** Încadrarea descriptivă a indicelui (nu o notă): sub 50, 50–90, 90–110, 110–150, peste 150. */
export function band(index: string): Band {
  const v = Number(index)
  if (v < 50) return 'mult-mai-mic'
  if (v < 90) return 'mai-mic'
  if (v <= 110) return 'in-linie'
  if (v <= 150) return 'mai-mare'
  return 'mult-mai-mare'
}
