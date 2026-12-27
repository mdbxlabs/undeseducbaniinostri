import { useSuspenseQuery } from '@tanstack/react-query'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { latestRo, stateFirmsQuery } from '../lib/extras'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

/** Garanțiile de stat și datoriile firmelor de stat: în afara datoriei publice. */
export function StateFirms() {
  const { data } = useSuspenseQuery(stateFirmsQuery)
  if (!data || (!data.verified && !PREVIEW)) return null
  const s = data.data.series
  const locale = getLocale()
  const rows = [
    { id: 'datorii', label: m.sf_liabilities(), pib: s.datorii_pib, lei: s.datorii_lei },
    { id: 'garantii', label: m.sf_guarantees(), pib: s.garantii_pib, lei: s.garantii_lei },
    { id: 'pierdere', label: m.sf_loss(), pib: s.pierdere_pib, lei: null },
  ]
  return (
    <section aria-labelledby="firme-stat" className="mt-16">
      <h2 id="firme-stat" className="text-xl font-bold">
        {m.sf_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.sf_note()}</p>
      <ul className="mt-6 grid list-none gap-8 p-0 md:grid-cols-3">
        {rows.map((r) => {
          const pib = latestRo(r.pib)
          if (!pib) return null
          const lei = r.lei?.RO?.[pib.year]
          return (
            <li key={r.id} className="border-t-2 border-ink pt-3">
              <p className="font-display text-4xl font-extrabold text-stamp tabular-nums [font-stretch:80%]">
                {formatPercent(pib.value, locale, 1)}
              </p>
              <p className="text-sm text-ink-soft">{m.sf_of_gdp({ year: pib.year })}</p>
              <p className="mt-2">{r.label}</p>
              {lei ? (
                <p className="text-sm font-bold">
                  {m.bn_lei({ value: formatDecimal(shiftDecimal(lei, 3), 1, locale) })}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
