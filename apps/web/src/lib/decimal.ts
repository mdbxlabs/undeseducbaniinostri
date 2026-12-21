/**
 * Formatare de valori zecimale primite ca text, fără a trece prin float.
 * Banii și procentele din surse rămân exacte; rotunjirea se face pe cifre.
 */

const SEPARATORS = {
  ro: { group: '.', decimal: ',' },
  en: { group: ',', decimal: '.' },
} as const

const DECIMAL_RE = /^-?\d+(\.\d+)?$/

/** Rotunjire „half away from zero” pe reprezentarea zecimală. */
export function roundDecimal(value: string, digits: number): string {
  if (!DECIMAL_RE.test(value)) throw new Error(`Nu este un număr zecimal: ${value}`)
  const negative = value.startsWith('-')
  const [intPart = '0', frac = ''] = (negative ? value.slice(1) : value).split('.')
  const padded = frac.padEnd(digits + 1, '0')
  const kept = intPart + padded.slice(0, digits)
  const roundUp = Number(padded[digits]) >= 5
  // BigInt: aritmetică exactă pe cifre, oricât de mare e numărul.
  const n = BigInt(kept) + (roundUp ? 1n : 0n)
  const s = n.toString().padStart(digits + 1, '0')
  const whole = s.slice(0, s.length - digits) || '0'
  const decimals = digits > 0 ? `.${s.slice(s.length - digits)}` : ''
  const isZero = /^0+$/.test(whole + decimals.slice(1))
  return `${negative && !isZero ? '-' : ''}${whole}${decimals}`
}

/** Împarte un zecimal la 10^power (ex. milioane → miliarde) mutând virgula. */
export function shiftDecimal(value: string, power: number): string {
  if (!DECIMAL_RE.test(value)) throw new Error(`Nu este un număr zecimal: ${value}`)
  const negative = value.startsWith('-')
  const [intPart = '0', frac = ''] = (negative ? value.slice(1) : value).split('.')
  const digits = intPart.padStart(power + 1, '0') + frac
  const point = digits.length - frac.length - power
  const result = `${digits.slice(0, point).replace(/^0+(?=\d)/, '')}.${digits.slice(point)}`
  return `${negative ? '-' : ''}${result.replace(/\.?0+$/, '') || '0'}`
}

export function formatDecimal(value: string, digits: number, locale: 'ro' | 'en'): string {
  const rounded = roundDecimal(value, digits)
  const { group, decimal } = SEPARATORS[locale]
  const negative = rounded.startsWith('-')
  const [intPart = '0', frac] = (negative ? rounded.slice(1) : rounded).split('.')
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, group)
  return `${negative ? '−' : ''}${grouped}${frac ? decimal + frac : ''}`
}

export function formatPercent(value: string, locale: 'ro' | 'en', digits = 1): string {
  const n = formatDecimal(value, digits, locale)
  return locale === 'ro' ? `${n} %` : `${n}%`
}
