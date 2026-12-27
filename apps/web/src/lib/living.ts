import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)
const change = z.object({ annual: decimal.nullable(), since2021: decimal.nullable() })
const amount = z.object({ eur: decimal, tone: decimal })
export const GROUPS = ['mancare', 'casa', 'sanatate', 'transport'] as const

const item = z.object({
  id: z.string(),
  group: z.enum(GROUPS),
  price: z.object({ month: z.string().regex(/^\d{4}-\d{2}$/), ro: change, ue: change }),
  level: z.object({ year: z.string(), value: decimal }).nullable(),
  trade: z.object({ year: z.string(), import: amount, export: amount }).nullable(),
})
const household = z.object({ period: z.string(), ro: decimal, ue: decimal.nullable() })
const snapshotSchema = z.object({
  sourceId: z.literal('eurostat-trai'),
  fetchedAt: z.string(),
  items: z.array(item).min(1),
  energy: z.object({
    dependency: z.object({
      year: z.string(),
      total: decimal.optional(),
      gaz: decimal.optional(),
      petrol: decimal.optional(),
      carbune: decimal.optional(),
    }),
    household: z.object({ curent: household, gaz: household }),
  }),
})

export type Living = z.infer<typeof snapshotSchema>
export type LivingItem = z.infer<typeof item>

const read = snapshot('trai.json', (raw) => snapshotSchema.parse(raw))

export async function loadLiving() {
  const data = await read()
  return { data, verified: isSourceActive('eurostat-trai') }
}

export const getLiving = createServerFn({ method: 'GET' }).handler(() => loadLiving())
export const livingQuery = queryOptions({ queryKey: ['living'], queryFn: () => getLiving() })

/** Bunurile ordonate după scumpirea din ultimul an; cele fără valoare rămân în afara listei. */
export function byAnnualChange(items: LivingItem[]) {
  return items
    .flatMap((i) => (i.price.ro.annual === null ? [] : [{ item: i, value: i.price.ro.annual }]))
    .sort((a, b) => Number(b.value) - Number(a.value))
}
