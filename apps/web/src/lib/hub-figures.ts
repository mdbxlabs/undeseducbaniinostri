import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { loadBread, priceYears, rebased } from './bread'
import { loadCdep } from './cdep'
import { loadVoturi } from './cdep-voturi'
import { loadOfficialKm } from './motorways'
import { loadSicap } from './sicap'

/**
 * Cifra de lângă fiecare pagină din hub, doar din surse cu stare de verificare proprie.
 * Se calculează pe server, ca hubul să nu încarce instantaneele întregi în browser.
 */
export const getHubFigures = createServerFn({ method: 'GET' }).handler(async () => {
  const [cdep, votes, sicap, km, bread] = await Promise.all([
    loadCdep(),
    loadVoturi(),
    loadSicap(),
    loadOfficialKm(),
    loadBread(),
  ])
  const lastKm = km?.series.at(-1)
  const year = priceYears(bread.data, 2021).at(-1)
  const price = year ? rebased(bread.data.preturi.magazin, 2021, year) : null
  return {
    deputies: {
      verified: cdep.verified,
      count: cdep.groups.reduce((n, g) => n + g.deputies.length, 0),
    },
    votes: { verified: votes.verified, count: votes.count, last: votes.last },
    contracts: { verified: sicap.verified, count: sicap.contracts },
    motorways: km && lastKm ? { verified: km.verified, km: lastKm.km, year: lastKm.year } : null,
    bread:
      year && price
        ? { verified: bread.verified, change: (Number(price) - 100).toFixed(1), year: String(year) }
        : null,
  }
})

export const hubFiguresQuery = queryOptions({
  queryKey: ['hub-figures'],
  queryFn: () => getHubFigures(),
})
