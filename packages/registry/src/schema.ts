import { z } from 'zod'

const localized = z.object({ ro: z.string().min(1), en: z.string().min(1) })

export const domains = [
  'buget',
  'achizitii',
  'firme',
  'statistici',
  'legi',
  'parlament',
  'integritate',
  'fonduri',
  'presa',
  'infrastructura',
] as const

export const statuses = ['planificat', 'in-lucru', 'activ', 'suspendat'] as const

export const sourceSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    domain: z.enum(domains),
    phase: z.number().int().min(0).max(4),
    status: z.enum(statuses),
    institution: z.string().min(1),
    name: localized,
    url: z.url(),
    measures: localized,
    notMeasured: localized,
    access: z.enum(['api', 'bulk', 'scrape', 'pdf']),
    format: z.array(z.string().min(1)).min(1),
    license: z.string().min(1),
    frequency: z.enum(['zilnic', 'săptămânal', 'lunar', 'trimestrial', 'anual']),
    verifiedAt: z.iso.date().nullable(),
    // Cine a verificat: un om sau verificatorul automat (docs/VERIFICARE.md, „verde”).
    verifiedBy: z.enum(['om', 'automat']).nullable().optional(),
  })
  .refine((s) => s.status !== 'activ' || s.verifiedAt !== null, {
    message: 'O sursă activă trebuie să aibă verifiedAt',
    path: ['verifiedAt'],
  })

export const registrySchema = z
  .object({
    $comment: z.string().optional(),
    sources: z.array(sourceSchema),
  })
  .refine((r) => new Set(r.sources.map((s) => s.id)).size === r.sources.length, {
    message: 'Id-urile surselor trebuie să fie unice',
  })

export type Source = z.infer<typeof sourceSchema>
export type Domain = (typeof domains)[number]
export type SourceStatus = (typeof statuses)[number]
