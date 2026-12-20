import { z } from 'zod'

/**
 * Politica de acces și reutilizare a fiecărei resurse (fișierul `politici.json`).
 *
 * Trei lucruri sunt ținute separat: nivelul de certitudine al dovezii (A–D), decizia de proiect
 * (`status`) și ce are voie codul să facă (`policy`, pe acțiuni). `unknown` nu înseamnă
 * permisiune. O resursă nu devine permisă pentru că e publică, pentru că robots.txt o lasă
 * liberă sau pentru că un alt proiect îi declară o licență. Nu este un aviz juridic.
 * Aceeași logică, în Python: `etl/src/udbn_etl/politici.py`; cazurile comune, în `politici.cazuri.json`.
 */

export const permissions = ['allowed', 'conditional', 'denied', 'unknown'] as const
export type Permission = (typeof permissions)[number]

export const runtimeStatuses = [
  'allowed',
  'conditional',
  'link_only',
  'quarantined',
  'blocked',
] as const
export type RuntimeStatus = (typeof runtimeStatuses)[number]

export const certainties = ['A', 'B', 'C', 'D'] as const

/** Acțiunile care se autorizează înainte de a fi executate. */
export const actions = ['acquire', 'classify', 'display', 'redistribute', 'archive'] as const
export type Action = (typeof actions)[number]

const policySchema = z.object({
  acquire: z.enum(permissions),
  automatedAccess: z.enum(permissions),
  classify: z.enum(permissions),
  display: z.enum(permissions),
  redistribute: z.enum(permissions),
  commercialUse: z.enum(permissions),
  archive: z.enum(permissions),
})

const yesNoUnknown = z.enum(['yes', 'no', 'unknown'])

const evidenceSchema = z.object({
  url: z.url(),
  quote: z.string().min(1).nullable(),
  consultedAt: z.iso.date().nullable(),
  note: z.string().nullable(),
})

export const resourceSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** Id-ul din `sources.json`; null pentru resurse care nu sunt (încă) surse. */
  sourceId: z
    .string()
    .regex(/^[a-z0-9-]+$/)
    .nullable(),
  publisher: z.string().min(1),
  status: z.enum(runtimeStatuses),
  certainty: z.enum(certainties),
  termsUrl: z.url().nullable(),
  robotsUrl: z.url().nullable(),
  licenseId: z.string().nullable(),
  licenseUrl: z.url().nullable(),
  statutoryBasis: z.string().nullable(),
  evidence: z.array(evidenceSchema),
  reviewedAt: z.iso.date().nullable(),
  reviewDueAt: z.iso.date().nullable(),
  policy: policySchema,
  /** Condițiile sub care o permisiune `conditional` este valabilă; se afișează public. */
  conditions: z.array(z.string().min(1)),
  /** Dacă nu e goală, doar aceste câmpuri pot fi folosite. */
  allowedFields: z.array(z.string().min(1)),
  attribution: z.string().nullable(),
  personalData: z.object({
    present: yesNoUnknown,
    basis: z.string().nullable(),
    sensitive: yesNoUnknown,
  }),
  access: z.object({
    mode: z.enum(['api', 'bulk', 'scrape', 'pdf']).nullable(),
    pollIntervalSeconds: z.number().int().positive().nullable(),
    minRequestIntervalSeconds: z.number().int().positive().optional(),
    maxConcurrency: z.number().int().min(1),
  }),
  retentionDays: z.number().int().positive().nullable(),
  notes: z.string(),
})

export const politiciSchema = z
  .object({
    $comment: z.string().optional(),
    version: z.literal(1),
    resources: z.array(resourceSchema),
  })
  .superRefine((doc, ctx) => {
    const ids = new Set<string>()
    doc.resources.forEach((r, i) => {
      const fail = (message: string) =>
        ctx.addIssue({ code: 'custom', message, path: ['resources', i] })
      if (ids.has(r.id)) fail(`id duplicat: ${r.id}`)
      ids.add(r.id)
      const p = r.policy
      const open = (v: Permission) => v === 'allowed' || v === 'conditional'
      if (r.status === 'blocked' || r.status === 'quarantined') {
        if (open(p.acquire) || open(p.display) || open(p.redistribute)) {
          fail(
            `${r.id}: o resursă ${r.status} nu poate avea acquire, display sau redistribute deschise`,
          )
        }
      }
      if (r.status === 'link_only' && (p.acquire !== 'denied' || p.automatedAccess !== 'denied')) {
        fail(`${r.id}: link_only cere acquire și automatedAccess denied`)
      }
      if (r.status === 'allowed') {
        if (r.evidence.length === 0) fail(`${r.id}: allowed cere cel puțin o dovadă`)
        if (r.certainty === 'D') fail(`${r.id}: allowed nu poate avea certitudine D`)
        if (!open(p.acquire) || !open(p.display)) {
          fail(`${r.id}: allowed cere acquire și display deschise`)
        }
      }
      if (r.status === 'conditional' && r.evidence.length === 0) {
        fail(`${r.id}: conditional cere cel puțin o dovadă`)
      }
      if (
        p.redistribute !== 'denied' &&
        r.personalData.present === 'yes' &&
        r.personalData.sensitive === 'yes'
      ) {
        fail(`${r.id}: date personale sensibile nu se redistribuie`)
      }
    })
  })

export type Resource = z.infer<typeof resourceSchema>
export type Policy = z.infer<typeof policySchema>

export type Decision = {
  ok: boolean
  level: 'allowed' | 'conditional' | 'denied'
  reason: string
  conditions: string[]
}

export type AuthorizeOptions = {
  /** Câmpurile pe care apelantul vrea să le folosească; trebuie să fie în `allowedFields`. */
  fields?: readonly string[]
  /** Contextul include licențiere, sponsorizare sau monetizare. */
  commercialContext?: boolean
  /** Accesul se face automat (implicit da pentru `acquire`). */
  automated?: boolean
}

const deny = (reason: string): Decision => ({ ok: false, level: 'denied', reason, conditions: [] })

/**
 * Poate `action` să se execute pe resursa `r`? `unknown` și `denied` refuză; `conditional` acceptă
 * și întoarce condițiile, pe care apelantul trebuie să le respecte (de exemplu atribuirea).
 */
export function authorize(r: Resource, action: Action, opts: AuthorizeOptions = {}): Decision {
  if (r.status === 'blocked') return deny(`${r.id}: resursă blocată`)
  if (r.status === 'quarantined') return deny(`${r.id}: resursă în carantină, neaprobată`)
  if (r.status === 'link_only' && action !== 'display') {
    return deny(`${r.id}: doar legătură, fără ${action}`)
  }
  const level = r.policy[action]
  if (level === 'denied') return deny(`${r.id}: ${action} refuzat`)
  if (level === 'unknown')
    return deny(`${r.id}: ${action} neconfirmat (unknown nu este permisiune)`)
  if (action === 'acquire' && (opts.automated ?? true)) {
    const a = r.policy.automatedAccess
    if (a === 'denied' || a === 'unknown') return deny(`${r.id}: accesul automat nu e permis`)
  }
  if (opts.commercialContext) {
    const c = r.policy.commercialUse
    if (c === 'denied' || c === 'unknown') return deny(`${r.id}: uz comercial neconfirmat`)
  }
  if (opts.fields && r.allowedFields.length > 0) {
    const extra = opts.fields.filter((f) => !r.allowedFields.includes(f))
    if (extra.length > 0) return deny(`${r.id}: câmpuri neautorizate: ${extra.join(', ')}`)
  }
  if (
    opts.fields &&
    r.allowedFields.length === 0 &&
    opts.fields.length > 0 &&
    r.status === 'link_only'
  ) {
    return deny(`${r.id}: legătura nu autorizează câmpuri`)
  }
  const conditional = level === 'conditional' || r.status === 'conditional'
  return {
    ok: true,
    level: conditional ? 'conditional' : 'allowed',
    reason: `${r.id}: ${action} permis`,
    conditions: conditional ? r.conditions : [],
  }
}

/** Resursele care țin de o sursă din registru: cea cu același id și cele care o numesc ca părinte. */
export function resourcesOf(resources: readonly Resource[], sourceId: string): Resource[] {
  return resources.filter((r) => r.id === sourceId || r.sourceId === sourceId)
}

/** Decizia pentru o sursă întreagă: cea mai permisivă dintre resursele ei; fără politică, refuz. */
export function authorizeSource(
  resources: readonly Resource[],
  sourceId: string,
  action: Action,
  opts: AuthorizeOptions = {},
): Decision {
  const own = resourcesOf(resources, sourceId)
  if (own.length === 0) return deny(`${sourceId}: nu are politică; refuz implicit`)
  const decisions = own.map((r) => authorize(r, action, opts))
  return (
    decisions.find((d) => d.level === 'allowed') ??
    decisions.find((d) => d.level === 'conditional') ??
    decisions[0] ??
    deny(`${sourceId}: nu are politică; refuz implicit`)
  )
}

/** Revizuiri depășite la data dată (ISO), pentru raportare; nu blochează nimic singure. */
export function overdue(resources: readonly Resource[], today: string): Resource[] {
  return resources.filter(
    (r) => r.status !== 'blocked' && r.reviewDueAt !== null && r.reviewDueAt < today,
  )
}
