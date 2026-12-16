/** Aritmetică exactă pe sume în lei (text zecimal) folosind bani întregi (BigInt). */

const RE = /^-?\d+(\.\d{1,2})?$/

export function toBani(lei: string): bigint {
  if (!RE.test(lei)) throw new Error(`Sumă invalidă: ${lei}`)
  const negative = lei.startsWith('-')
  const [i = '0', f = ''] = (negative ? lei.slice(1) : lei).split('.')
  const bani = BigInt(i) * 100n + BigInt(f.padEnd(2, '0'))
  return negative ? -bani : bani
}

/** Împărțire cu rotunjire la cel mai apropiat întreg (jumătățile departe de zero). */
export function divRound(a: bigint, b: bigint): bigint {
  if (b === 0n) throw new Error('Împărțire la zero')
  const sign = a < 0n !== b < 0n ? -1n : 1n
  const x = a < 0n ? -a : a
  const y = b < 0n ? -b : b
  return sign * ((2n * x + y) / (2n * y))
}

/** Lei pe locuitor, rotunjit la leu: text întreg. */
export function perCapita(lei: string | null, population: number | null): string | null {
  if (lei === null || !population) return null
  return divRound(toBani(lei), BigInt(population) * 100n).toString()
}

/** Procent cu o zecimală: text de forma „12.3”. */
export function percent(part: string | null, whole: string | null): string | null {
  if (part === null || whole === null) return null
  const w = toBani(whole)
  if (w === 0n) return null
  const tenths = divRound(toBani(part) * 1000n, w)
  const neg = tenths < 0n
  const abs = neg ? -tenths : tenths
  return `${neg ? '-' : ''}${abs / 10n}.${abs % 10n}`
}

/** Mediana unor întregi (text); pentru număr par, media celor două din mijloc, rotunjită. */
export function median(values: string[]): string | null {
  if (values.length === 0) return null
  const sorted = values.map(BigInt).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
  const mid = Math.floor(sorted.length / 2)
  if (sorted.length % 2 === 1) return (sorted[mid] as bigint).toString()
  return divRound((sorted[mid - 1] as bigint) + (sorted[mid] as bigint), 2n).toString()
}

export function compareDecimal(a: string, b: string): number {
  const x = toScaled(a)
  const y = toScaled(b)
  return x < y ? -1 : x > y ? 1 : 0
}

function toScaled(v: string): bigint {
  const neg = v.startsWith('-')
  const [i = '0', f = ''] = (neg ? v.slice(1) : v).split('.')
  const n = BigInt(i) * 1000000n + BigInt(f.padEnd(6, '0').slice(0, 6))
  return neg ? -n : n
}
