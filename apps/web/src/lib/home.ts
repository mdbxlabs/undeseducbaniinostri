import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { latestSpending, loadBgc } from './bgc'
import { loadDebt, value } from './debt'
import { byYear, loadRoads } from './roads'
import { SPENDING } from './spending-lines'

const W = 220
const H = 150

/**
 * Miniaturile primei pagini, din date reale și calculate pe server (pagina nu încarcă
 * fișierele mari): conturul județelor, datoria pe ani, contractele de drumuri pe ani.
 * Fiecare vine cu starea ei de verificare.
 */
export const getHomeMinis = createServerFn({ method: 'GET' }).handler(async () => {
  const geo = (await import('../data/judete.geo.json'))
    .default as unknown as FeatureCollection<Geometry>
  const projection = geoMercator().fitSize([W, H], geo)
  const path = geoPath(projection)
  const map = geo.features.map((f) => path(f) ?? '').filter(Boolean)

  const debt = await loadDebt()
  const debtYears = debt.years.filter((y) => y >= 2005)
  const debtSeries = debtYears.map((y) => ({ x: y, v: value(debt, 'RO', 'GD', 'PC_GDP', y) }))
  const lastDebt = [...debtSeries].reverse().find((p) => p.v !== null) ?? null

  const roads = await loadRoads()
  const roadYears = roads ? byYear(roads.awards) : []

  // Cheltuielile din anul curent: execuția lunară a Ministerului Finanțelor.
  const bgc = await loadBgc()
  const latest = latestSpending(
    bgc.periods,
    SPENDING.map(([key]) => key),
    5,
  )
  const spending = latest ? { ...latest, verified: bgc.verified } : null

  return {
    spending,
    size: { w: W, h: H },
    map,
    debt: {
      verified: debt.verified,
      series: debtSeries,
      last: lastDebt,
    },
    roads: roads
      ? {
          verified: roads.verified,
          // Milioane de euro, întregi: doar pentru desen; cifrele exacte sunt pe pagină.
          series: roadYears.map((y) => ({ x: y.year, v: Number(y.motorway / 1_000_000n) })),
          total: String(roadYears.reduce((s, y) => s + y.motorway, 0n)),
          from: roadYears[0]?.year ?? null,
          to: roadYears.at(-1)?.year ?? null,
        }
      : null,
  }
})

export const homeMinisQuery = queryOptions({
  queryKey: ['home-minis'],
  queryFn: () => getHomeMinis(),
})
