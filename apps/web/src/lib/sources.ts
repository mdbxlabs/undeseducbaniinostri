import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import type { Domain, Source, SourceStatus } from '@udbn/registry'
import { m } from '../paraglide/messages.js'

/**
 * Citirea registrului trece printr-o funcție de server: azi registrul e un JSON
 * versionat, mâine va veni din Postgres, fără să schimbăm paginile.
 */
export const getSources = createServerFn({ method: 'GET' }).handler(async () => {
  const { sources } = await import('@udbn/registry')
  return sources
})

export const sourcesQuery = queryOptions({
  queryKey: ['sources'],
  queryFn: () => getSources(),
})

export function domainLabel(domain: Domain): string {
  const labels: Record<Domain, () => string> = {
    buget: m.d_buget,
    achizitii: m.d_achizitii,
    firme: m.d_firme,
    statistici: m.d_statistici,
    legi: m.d_legi,
    parlament: m.d_parlament,
    integritate: m.d_integritate,
    fonduri: m.d_fonduri,
    presa: m.d_presa,
    infrastructura: m.d_infrastructura,
  }
  return labels[domain]()
}

export function statusLabel(status: SourceStatus): string {
  const labels: Record<SourceStatus, () => string> = {
    planificat: m.s_planificat,
    'in-lucru': m.s_in_lucru,
    activ: m.s_activ,
    suspendat: m.s_suspendat,
  }
  return labels[status]()
}

export type { Source }
