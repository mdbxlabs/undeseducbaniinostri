import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'
import { getLegislativeBills } from './legislative'
import { partiesOf } from './party-label'

export const partiesInput = z.object({
  an: z
    .string()
    .regex(/^\d{4}$/)
    .optional(),
})

export const getParties = createServerFn({ method: 'GET' })
  .validator(partiesInput)
  .handler(async ({ data }) => {
    const { bills, years } = await getLegislativeBills()
    const rows = new Map<string, { initiatives: number; laws: number; alone: number }>()
    for (const b of bills) {
      if (data.an && !b.id.endsWith(`/${data.an}`)) continue
      const ps = partiesOf(b.initiators)
      for (const p of ps) {
        const r = rows.get(p) ?? { initiatives: 0, laws: 0, alone: 0 }
        r.initiatives++
        if (b.law) r.laws++
        if (ps.length === 1) r.alone++
        rows.set(p, r)
      }
    }
    const s = sources.find((x) => x.id === 'senat-legis')
    return {
      years,
      year: data.an ?? null,
      parties: [...rows.entries()]
        .map(([name, r]) => ({ name, ...r }))
        .sort((a, b) => b.initiatives - a.initiatives || a.name.localeCompare(b.name, 'ro')),
      verified: s?.status === 'activ' && s.verifiedAt !== null,
    }
  })

export const partiesQuery = (input: z.infer<typeof partiesInput>) =>
  queryOptions({
    queryKey: ['parties', input],
    queryFn: () => getParties({ data: input }),
    placeholderData: (prev) => prev,
  })
