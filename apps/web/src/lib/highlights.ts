import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { balance, getBgc } from './bgc'
import { getLegislative } from './legislative'
import { lowOwnRevenue } from './local-budgets'
import { getProcurement } from './procurement'

/**
 * Câte o cifră din fiecare secțiune, pentru prima pagină. Fiecare vine cu propria
 * stare de verificare; pagina le arată doar pe cele verificate (sau în previzualizare).
 */
export const getHighlights = createServerFn({ method: 'GET' }).handler(async () => {
  const [bgc, proc, leg] = await Promise.all([
    getBgc(),
    getProcurement({ data: {} }),
    getLegislative({ data: {} }),
  ])
  const last = bgc.periods.at(-1)
  const bal = last ? balance(last) : null
  // Anul în curs, cu data până la care sunt date: prima pagină vorbește despre ce e acum.
  return {
    localities: await lowOwnRevenue(),
    deficit:
      last && bal?.amount
        ? { end: last.end, amount: bal.amount, pib: bal.pib, verified: bgc.verified }
        : null,
    procurement: {
      year: proc.year,
      until: proc.fetchedAt,
      notices: proc.summary.notices,
      valueRon: proc.summary.value.RON ?? null,
      verified: proc.verified,
    },
    laws: {
      year: leg.year,
      until: leg.fetchedAt,
      laws: leg.summary.laws,
      ordinances: leg.summary.lawsApprovingOrdinances,
      verified: leg.verified,
    },
  }
})

export const highlightsQuery = queryOptions({
  queryKey: ['highlights'],
  queryFn: () => getHighlights(),
})
