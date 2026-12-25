import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection, Geometry } from 'geojson'
import { cell, DIVISIONS, loadCofog } from './cofog'
import { loadDebt, value } from './debt'
import { byYear, loadRoads } from './roads'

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

  // Cheltuielile publice pe domenii, din ultimul an cu total publicat.
  const cofog = await loadCofog()
  const year = [...cofog.years].reverse().find((y) => cell(cofog, 'RO', y, 'TOTAL', 'MIO_NAC'))
  const total = year ? cell(cofog, 'RO', year, 'TOTAL', 'MIO_NAC') : null
  const spending =
    year && total
      ? {
          verified: cofog.verified,
          year,
          total,
          top: DIVISIONS.map((code) => ({
            code,
            share: cell(cofog, 'RO', year, code, 'PC_TOT'),
            amount: cell(cofog, 'RO', year, code, 'MIO_NAC'),
          }))
            .sort((a, b) => Number(b.share ?? -1) - Number(a.share ?? -1))
            .slice(0, 5),
        }
      : null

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
