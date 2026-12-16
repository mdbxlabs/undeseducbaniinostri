import { useSuspenseQuery } from '@tanstack/react-query'
import type { FeatureCollection, Geometry } from 'geojson'
import { useState } from 'react'
import regions from '../data/regiuni.geo.json'
import { formatDecimal } from '../lib/decimal'
import { completeYear, kmAt, REGIONS, roadRegionsQuery } from '../lib/road-regions'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { ChoroplethMap } from './charts/choropleth-map'

type RegionProps = { region: string; name: string }
const geo = regions as unknown as FeatureCollection<Geometry, RegionProps>
const nameOf = Object.fromEntries(geo.features.map((f) => [f.properties.region, f.properties.name]))

/** Harta kilometrilor de autostradă pe regiunile de dezvoltare (Eurostat tran_r_net). */
export function RoadRegionsSection() {
  const { data } = useSuspenseQuery(roadRegionsQuery)
  const locale = getLocale()
  const [selected, setSelected] = useState<string | undefined>()
  if (!data) return null
  const year = completeYear(data)
  if (year === null) return null
  const first = data.years.find((y) => REGIONS.every((r) => kmAt(data, r, y) !== null))
  const km = (v: string | null) =>
    v === null ? m.budget_missing() : `${formatDecimal(v, 0, locale)} km`
  const values = Object.fromEntries(
    REGIONS.map((r) => {
      const v = kmAt(data, r, year)
      return [r, v === null ? undefined : { value: Number(v), text: km(v) }]
    }),
  )
  return (
    <section aria-labelledby="autostrazi-regiuni" className="mt-16">
      <h2 id="autostrazi-regiuni" className="text-2xl font-bold">
        {m.roadreg_title({ year: String(year) })}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.roadreg_note()}</p>
      <div className="mt-6 grid gap-8 lg:grid-cols-[3fr_2fr]">
        <ChoroplethMap<RegionProps>
          geo={geo}
          idOf={(p) => p.region}
          nameOf={(p) => p.name}
          values={values}
          selected={selected}
          onSelect={setSelected}
          ariaLabel={m.roadreg_title({ year: String(year) })}
          missingLabel={m.budget_missing()}
          legendLabel={m.roadreg_legend()}
        />
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.roadreg_col_region()}
                </th>
                {first !== undefined && first !== year ? (
                  <th scope="col" className="py-2 pr-4 text-right">
                    {first}
                  </th>
                ) : null}
                <th scope="col" className="py-2 text-right">
                  {year}
                </th>
              </tr>
            </thead>
            <tbody>
              {REGIONS.map((r) => (
                <tr
                  key={r}
                  className={`border-b border-rule ${selected === r ? 'bg-paper-deep' : ''}`}
                >
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {nameOf[r] ?? r}
                  </th>
                  {first !== undefined && first !== year ? (
                    <td className="py-2 pr-4 text-right">{km(kmAt(data, r, first))}</td>
                  ) : null}
                  <td className="py-2 text-right">{km(kmAt(data, r, year))}</td>
                </tr>
              ))}
              <tr className="border-t-2 border-ink font-bold">
                <th scope="row" className="py-2 pr-4">
                  {m.roadreg_total()}
                </th>
                {first !== undefined && first !== year ? (
                  <td className="py-2 pr-4 text-right">{km(kmAt(data, 'RO', first))}</td>
                ) : null}
                <td className="py-2 text-right">{km(kmAt(data, 'RO', year))}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>
  )
}
