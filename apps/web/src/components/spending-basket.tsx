import { formatDecimal } from '../lib/decimal'
import { type Indicator, indicatorValue, latestYear } from '../lib/indicators'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const NAMES: Record<string, () => string> = {
  cos_cp01: m.soc_cos_cp01,
  cos_cp02: m.soc_cos_cp02,
  cos_cp03: m.soc_cos_cp03,
  cos_cp04: m.soc_cos_cp04,
  cos_cp05: m.soc_cos_cp05,
  cos_cp06: m.soc_cos_cp06,
  cos_cp07: m.soc_cos_cp07,
  cos_cp08: m.soc_cos_cp08,
  cos_cp09: m.soc_cos_cp09,
  cos_cp10: m.soc_cos_cp10,
  cos_cp11: m.soc_cos_cp11,
  cos_cp12: m.soc_cos_cp12,
  cos_cp13: m.soc_cos_cp13,
}

/** „Din 100 de lei”: ponderile consumului gospodăriilor, România față de media UE. */
export function Basket({ items }: { items: Indicator[] }) {
  const years = items.map(latestYear).filter((y) => y !== null)
  if (!years.length) return null
  const year = Math.min(...years)
  const locale = getLocale()
  const rows = items
    .flatMap((i) => {
      const ro = indicatorValue(i, 'RO', year)
      return ro ? [{ id: i.id, ro, eu: indicatorValue(i, 'EU27_2020', year) }] : []
    })
    .sort((a, b) => Number(b.ro) - Number(a.ro))
  const max = Math.max(...rows.flatMap((r) => [Number(r.ro), Number(r.eu ?? 0)]))
  const width = (v: string) => `${(Number(v) / max) * 100}%`
  return (
    <section aria-labelledby="cos" className="mt-14">
      <h2 id="cos" className="text-xl font-bold">
        {m.soc_basket_title({ year: String(year) })}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.soc_basket_note()}</p>
      <ul className="mt-5 max-w-2xl space-y-4">
        {rows.map((r) => (
          <li key={r.id}>
            <p className="flex justify-between gap-3">
              <span>{NAMES[r.id]?.() ?? r.id}</span>
              <span className="font-bold whitespace-nowrap">
                {m.soc_basket_ro({ v: formatDecimal(r.ro, 1, locale) })}
              </span>
            </p>
            <div className="relative mt-1 h-3 border-b border-rule">
              <div className="h-full bg-stamp" style={{ width: width(r.ro) }} />
              {r.eu ? (
                <div className="absolute -top-1 h-5 w-0.5 bg-ink" style={{ left: width(r.eu) }} />
              ) : null}
            </div>
            {r.eu ? (
              <p className="mt-1 text-sm text-ink-soft">
                {m.soc_basket_eu({ v: formatDecimal(r.eu, 1, locale) })}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}
