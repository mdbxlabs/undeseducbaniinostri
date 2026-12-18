import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'
import { roundDecimal, shiftDecimal } from './decimal'

const num = z
  .string()
  .regex(/^\d+(\.\d+)?$/)
  .nullable()
const snapshotSchema = z.object({
  sourceId: z.literal('ue-buletin-petrolier'),
  url: z.string(),
  fetchedAt: z.string(),
  unit: z.literal('EUR/1000 l'),
  rateUnit: z.literal('EUR pentru 1 RON'),
  rows: z.array(z.tuple([z.string(), num, num, num, num, num])),
})

export type Week = {
  date: string
  roPetrol: string | null
  roDiesel: string | null
  roRate: string | null
  euPetrol: string | null
  euDiesel: string | null
}
export type FuelData = { fetchedAt: string; url: string; weeks: Week[]; verified: boolean }

// Instantaneul ajunge pe main abia după aprobare: până atunci secțiunea nu apare.
const files = import.meta.glob('../data/carburanti.json', { import: 'default' })

export async function loadFuel(): Promise<FuelData | null> {
  const load = files['../data/carburanti.json']
  if (!load) return null
  const snap = snapshotSchema.parse(await load())
  const s = sources.find((x) => x.id === 'ue-buletin-petrolier')
  return {
    fetchedAt: snap.fetchedAt,
    url: snap.url,
    verified: s?.status === 'activ' && s.verifiedAt !== null,
    weeks: snap.rows.map(([date, roPetrol, roDiesel, roRate, euPetrol, euDiesel]) => ({
      date,
      roPetrol,
      roDiesel,
      roRate,
      euPetrol,
      euDiesel,
    })),
  }
}

/**
 * Ce are nevoie pagina: prima săptămână din fiecare lună de la 2008 (graficele) și ultima
 * săptămână cu prețuri pentru România (cifrele și calculatorul). Restul de ~1.100 de
 * săptămâni nu se mai serializează în HTML.
 */
export function trimFuel(d: FuelData | null): FuelData | null {
  if (!d) return d
  const keep = new Set<string>(firstWeekOfMonth(d.weeks, CHART_FROM).map((w) => w.date))
  const latest = latestRo(d.weeks)
  if (latest) keep.add(latest.date)
  return { ...d, weeks: d.weeks.filter((w) => keep.has(w.date)) }
}

export const CHART_FROM = '2008-01-01'

export const getFuel = createServerFn({ method: 'GET' }).handler(async () =>
  trimFuel(await loadFuel()),
)
export const fuelQuery = queryOptions({ queryKey: ['fuel'], queryFn: () => getFuel() })

// Aritmetică zecimală exactă: numere întregi scalate, fără virgulă mobilă.
const SCALE = 12
const toScaled = (v: string): bigint => {
  const [i = '0', f = ''] = v.split('.')
  return BigInt(i + f.padEnd(SCALE, '0').slice(0, SCALE))
}
const fromScaled = (n: bigint): string => {
  const s = n.toString().padStart(SCALE + 1, '0')
  return `${s.slice(0, -SCALE)}.${s.slice(-SCALE)}`
}
const TEN = 10n ** BigInt(SCALE)

/** Euro pe litru din euro la 1.000 de litri (doar mutarea virgulei). */
export const eurPerLiter = (eurPer1000: string) => shiftDecimal(eurPer1000, 3)

/** Lei pe litru: euro la 1.000 l împărțit la 1.000 și la cursul buletinului (euro pentru 1 leu). */
export function leiPerLiter(eurPer1000: string, rate: string): string | null {
  const r = toScaled(rate)
  if (r === 0n) return null
  const eurL = toScaled(eurPerLiter(eurPer1000))
  return roundDecimal(fromScaled((eurL * TEN) / r), 2)
}

/** Text introdus de om („12.000”, „6,5”) ca număr zecimal pozitiv, sau null. */
export function parseInput(raw: string): string | null {
  const t = raw.replace(/\s/g, '')
  if (!t) return null
  const normalized = t.includes(',')
    ? t.replace(/\./g, '').replace(',', '.')
    : t.replace(/\.(?=\d{3}(\D|$))/g, '')
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null
  return toScaled(normalized) > 0n ? normalized : null
}

/** Cost anual: km × (litri la 100 km) / 100 × preț pe litru. Text cu două zecimale. */
export function annualCost(km: string, per100: string, pricePerLiter: string): string {
  const liters = (toScaled(km) * toScaled(per100)) / TEN / 100n
  return roundDecimal(fromScaled((liters * toScaled(pricePerLiter)) / TEN), 2)
}

export function annualLiters(km: string, per100: string): string {
  return roundDecimal(fromScaled((toScaled(km) * toScaled(per100)) / TEN / 100n), 0)
}

/** Prima săptămână raportată din fiecare lună: o valoare observată, nu o medie. */
export function firstWeekOfMonth(weeks: readonly Week[], from: string): Week[] {
  const seen = new Set<string>()
  return weeks.filter((w) => {
    if (w.date < from) return false
    const k = w.date.slice(0, 7)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Ultima săptămână cu prețuri pentru România. */
export function latestRo(weeks: readonly Week[]): Week | undefined {
  return [...weeks].reverse().find((w) => w.roPetrol !== null && w.roRate !== null)
}
