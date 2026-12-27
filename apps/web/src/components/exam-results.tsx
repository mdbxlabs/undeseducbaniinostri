import { useSuspenseQuery } from '@tanstack/react-query'
import { formatDecimal } from '../lib/decimal'
import { countyRanking, examsQuery, percent } from '../lib/exams'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { BarList } from './bar-list'

const num = (v: number | string, digits = 0) => formatDecimal(String(v), digits, getLocale())
const pct = (v: number) => `${num(v.toFixed(1), 1)} %`

/** Examenele naționale: oraș față de sat și județele, din fișierele ministerului. */
export function ExamResults() {
  const { data } = useSuspenseQuery(examsQuery)
  if (!data.verified && !PREVIEW) return null
  const d = data.data
  const ranking = countyRanking(d)
  if (!ranking) return null
  const { year } = ranking
  const en = d.en[year]
  const bac = d.bac[year]
  const places = [
    { id: 'URBAN', label: m.ex_urban() },
    { id: 'RURAL', label: m.ex_rural() },
  ]
  return (
    <>
      {en ? (
        <section aria-labelledby="ex-en" className="mt-16">
          <h2 id="ex-en" className="text-xl font-bold">
            {m.ex_en_title({ year })}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">
            {m.ex_en_note({
              n: num(en.total.candidates),
              share: pct(percent(en.total.atLeast5, en.total.candidates)),
              average: num(en.total.average, 2),
            })}
          </p>
          <BarList
            max={10}
            rows={places.flatMap((p) => {
              const v = en.residence[p.id]
              return v
                ? [{ id: p.id, label: p.label, value: num(v.average, 2), size: Number(v.average) }]
                : []
            })}
          />
        </section>
      ) : null}
      {bac ? (
        <section aria-labelledby="ex-bac" className="mt-16">
          <h2 id="ex-bac" className="text-xl font-bold">
            {m.ex_bac_title({ year })}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">
            {m.ex_bac_note({
              passed: num(bac.total.passed),
              present: num(bac.total.present),
              share: pct(percent(bac.total.passed, bac.total.present)),
            })}
          </p>
          <BarList
            max={100}
            rows={places.flatMap((p) => {
              const v = bac.residence[p.id]
              if (!v) return []
              const rate = percent(v.passed, v.present)
              return [{ id: p.id, label: p.label, value: pct(rate), size: rate }]
            })}
          />
        </section>
      ) : null}
      <section aria-labelledby="ex-jud" className="mt-16">
        <h2 id="ex-jud" className="text-xl font-bold">
          {m.ex_counties_title({ year })}
        </h2>
        <BarList
          max={100}
          rows={ranking.rows.map((r) => ({
            id: r.county,
            label: r.county,
            value: pct(r.rate),
            size: r.rate,
            note: r.average ? m.ex_county_en({ average: num(r.average, 2) }) : undefined,
          }))}
        />
        <p className="mt-6 max-w-prose text-sm text-ink-soft">{m.ex_source()}</p>
      </section>
    </>
  )
}
