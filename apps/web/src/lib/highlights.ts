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
  // Ultimul an încheiat, ca să nu comparăm un an parțial.
  const procYear = proc.years.filter((y) => y < proc.fetchedAt.slice(0, 4)).at(-1)
  const procFull = procYear ? await getProcurement({ data: { an: procYear } }) : null
  const legYear = leg.years.filter((y) => y < leg.fetchedAt.slice(0, 4)).at(-1)
  const legFull = legYear ? await getLegislative({ data: { an: legYear } }) : null
  return {
    localities: await lowOwnRevenue(),
    deficit:
      last && bal?.amount
        ? { end: last.end, amount: bal.amount, pib: bal.pib, verified: bgc.verified }
        : null,
    procurement: procFull
      ? {
          year: procFull.year,
          notices: procFull.summary.notices,
          valueRon: procFull.summary.value.RON ?? null,
          verified: procFull.verified,
        }
      : null,
    laws: legFull
      ? {
          year: legFull.year,
          laws: legFull.summary.laws,
          ordinances: legFull.summary.lawsApprovingOrdinances,
          verified: legFull.verified,
        }
      : null,
  }
})

export const highlightsQuery = queryOptions({
  queryKey: ['highlights'],
  queryFn: () => getHighlights(),
})
