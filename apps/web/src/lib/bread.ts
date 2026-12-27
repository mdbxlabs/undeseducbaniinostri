import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const series = z.record(z.string(), z.string().regex(/^\d+(\.\d+)?$/))
const trade = z.record(
  z.string(),
  z.object({ eur: z.string().regex(/^\d+$/), tone: z.string().regex(/^\d+$/) }),
)
const flows = z.object({ import: trade, export: trade })
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-paine'),
  fetchedAt: z.string(),
  productieMiiTone: series,
  comert: z.object({ grau: flows, faina: flows, panificatie: flows }),
  preturi: z.object({ ferma: series, industrie: series, magazin: series }),
})

export type Bread = z.infer<typeof snapshotSchema>
export type Trade = { eur: string; tone: string }

const read = snapshot('paine.json', (raw) => snapshotSchema.parse(raw))

export async function loadBread() {
  const data = await read()
  return { data, verified: isSourceActive('eurostat-paine') }
}

export const getBread = createServerFn({ method: 'GET' }).handler(() => loadBread())
export const breadQuery = queryOptions({ queryKey: ['bread'], queryFn: () => getBread() })

/** Ultimul an prezent în toate seriile de comerț și în producție. */
export function breadYear(d: Bread): number {
  const sets = [
    d.productieMiiTone,
    ...Object.values(d.comert).flatMap((f) => [f.import, f.export]),
  ].map((s) => Object.keys(s).map(Number))
  const [first = [], ...rest] = sets
  return Math.max(...first.filter((y) => rest.every((s) => s.includes(y))))
}

/** Prețul mediu al unei tone, în euro întregi (rotunjit); null fără cantitate. */
export function eurPerTonne(t: Trade | undefined): string | null {
  if (!t) return null
  const tone = BigInt(t.tone)
  if (tone === 0n) return null
  return String((BigInt(t.eur) * 2n + tone) / (tone * 2n))
}

/** Indice rebazat: anul `base` = 100. Este un raport între indici, nu o sumă de bani. */
export function rebased(s: Record<string, string>, base: number, year: number): string | null {
  const b = s[String(base)]
  const v = s[String(year)]
  if (!b || !v) return null
  return ((Number(v) / Number(b)) * 100).toFixed(1)
}

/** Anii în care toate cele trei trepte de preț au valoare, de la `base` încolo. */
export function priceYears(d: Bread, base: number): number[] {
  const { ferma, industrie, magazin } = d.preturi
  return Object.keys(ferma)
    .filter((y) => Number(y) >= base && y in industrie && y in magazin)
    .map(Number)
    .sort((a, b) => a - b)
}
