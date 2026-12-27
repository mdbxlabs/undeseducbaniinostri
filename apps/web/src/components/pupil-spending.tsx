import { useSuspenseQuery } from '@tanstack/react-query'
import { formatDecimal } from '../lib/decimal'
import { latestRo, pupilSpendingQuery } from '../lib/extras'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { BarList } from './bar-list'

const GEOS = ['RO', 'BG', 'HU', 'PL', 'EU27_2020'] as const

function geoName(geo: string) {
  if (geo === 'EU27_2020') return m.ex_eu_average()
  return new Intl.DisplayNames(getLocale(), { type: 'region' }).of(geo) ?? geo
}

/** Cheltuiala publică pe elev, România față de vecini și media UE, pe niveluri. */
export function PupilSpending() {
  const { data } = useSuspenseQuery(pupilSpendingQuery)
  if (!data || (!data.verified && !PREVIEW)) return null
  const s = data.data.series
  const levels = [
    { id: 'primar', label: m.ex_primary(), values: s.primar },
    { id: 'gimnaziu', label: m.ex_secondary(), values: s.gimnaziu },
    { id: 'liceu', label: m.ex_high(), values: s.liceu },
    { id: 'superior', label: m.ex_university(), values: s.superior },
  ]
  return (
    <section aria-labelledby="ex-cost" className="mt-16">
      <h2 id="ex-cost" className="text-xl font-bold">
        {m.ex_cost_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.ex_cost_note()}</p>
      <div className="mt-4 grid gap-8 md:grid-cols-2">
        {levels.map((level) => {
          const ro = latestRo(level.values)
          if (!ro) return null
          return (
            <div key={level.id}>
              <h3 className="font-bold">
                {level.label} ({ro.year})
              </h3>
              <BarList
                rows={GEOS.flatMap((geo) => {
                  const v = level.values[geo]?.[ro.year]
                  return v
                    ? [
                        {
                          id: geo,
                          label: geoName(geo),
                          value: formatDecimal(v, 0, getLocale()),
                          size: Number(v),
                        },
                      ]
                    : []
                })}
              />
            </div>
          )
        })}
      </div>
    </section>
  )
}
