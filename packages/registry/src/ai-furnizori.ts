import { z } from 'zod'

/**
 * Evidența furnizorilor de modele de limbaj. Un furnizor poate fi activat doar cu toate câmpurile
 * de verificare completate: `unknown` și lipsa unei adrese înseamnă «neactivat».
 */
const url = z.string().url().nullable()

export const furnizorSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]+$/),
    name: z.string().min(1),
    authentication: z.enum(['api-key', 'oauth-pkce', 'subscription-delegation']),
    browserAccess: z.enum(['supported', 'restricted', 'unverified']),
    retention: z.enum(['zero', 'limited', 'variable', 'unknown']),
    training: z.enum(['disabled', 'opt-out', 'variable', 'unknown']),
    processingRegions: z.array(z.string()),
    endpoint: url,
    dpaUrl: url,
    privacyPolicyUrl: url,
    termsUrl: url,
    verifiedAt: z.string().date().nullable(),
    enabled: z.boolean(),
    note: z.string(),
  })
  .superRefine((f, ctx) => {
    if (!f.enabled) return
    const lipsuri: string[] = []
    if (!f.verifiedAt) lipsuri.push('verifiedAt')
    if (!f.endpoint) lipsuri.push('endpoint')
    if (!f.privacyPolicyUrl) lipsuri.push('privacyPolicyUrl')
    if (!f.termsUrl) lipsuri.push('termsUrl')
    if (f.browserAccess !== 'supported') lipsuri.push('browserAccess')
    if (f.retention === 'unknown') lipsuri.push('retention')
    if (f.training === 'unknown') lipsuri.push('training')
    if (f.processingRegions.length === 0) lipsuri.push('processingRegions')
    if (lipsuri.length) {
      ctx.addIssue({
        code: 'custom',
        message: `furnizor activat fără verificare completă: ${lipsuri.join(', ')}`,
      })
    }
  })

export const furnizoriSchema = z.object({
  version: z.literal(1),
  note: z.string(),
  providers: z.array(furnizorSchema).refine((p) => new Set(p.map((x) => x.id)).size === p.length, {
    message: 'identificatori duplicați',
  }),
})

export type Furnizor = z.infer<typeof furnizorSchema>
