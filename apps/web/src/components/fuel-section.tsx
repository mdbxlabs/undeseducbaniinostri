import { useSuspenseQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { formatDecimal } from '../lib/decimal'
import {
  annualCost,
  annualLiters,
  CHART_FROM,
  eurPerLiter,
  firstWeekOfMonth,
  fuelQuery,
  latestRo,
  leiPerLiter,
  parseInput,
  type Week,
} from '../lib/fuel'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { TrendLine } from './charts/trend-line'
import { PreviewBanner } from './theme-page'
import { TextField } from './ui/input'
import { SelectField } from './ui/select'

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'
const MONTHS = [
  'ian.',
  'feb.',
  'mar.',
  'apr.',
  'mai',
  'iun.',
  'iul.',
  'aug.',
  'sept.',
  'oct.',
  'nov.',
  'dec.',
]

/** Prețurile carburanților (buletinul petrolier UE) și un calculator personal. */
export function FuelSection() {
  const { data } = useSuspenseQuery(fuelQuery)
  const locale = getLocale()
  const latest = data ? latestRo(data.weeks) : undefined
  const months = useMemo(() => (data ? firstWeekOfMonth(data.weeks, CHART_FROM) : []), [data])
  const leiPetrol =
    latest?.roPetrol && latest.roRate ? leiPerLiter(latest.roPetrol, latest.roRate) : null
  const leiDiesel =
    latest?.roDiesel && latest.roRate ? leiPerLiter(latest.roDiesel, latest.roRate) : null
  const [fuel, setFuel] = useState<'benzina' | 'motorina'>('benzina')
  const [price, setPrice] = useState<string | null>(null)
  const [km, setKm] = useState('12.000')
  const [cons, setCons] = useState('6,5')
  if (!data || !latest || (!data.verified && !PREVIEW)) return null

  const defaultPrice = (fuel === 'benzina' ? leiPetrol : leiDiesel) ?? ''
  const priceText = price ?? formatDecimal(defaultPrice || '0', 2, locale)
  const p = parseInput(priceText)
  const k = parseInput(km)
  const c = parseInput(cons)
  const x = (w: Week) => Number(w.date.slice(0, 4)) * 12 + Number(w.date.slice(5, 7)) - 1
  const xLabel = (i: number) => `${MONTHS[i % 12]} ${Math.floor(i / 12)}`
  const yearTicks = months.map(x).filter((i) => i % 12 === 0 && Math.floor(i / 12) % 4 === 0)
  const eurL = (v: string) => m.fuel_eur_l({ value: formatDecimal(v, 2, locale) })
  const series = (key: 'Petrol' | 'Diesel') => [
    {
      id: 'ro',
      label: m.fuel_series_ro(),
      style: 'primary' as const,
      points: months.map((w) => {
        const v = w[`ro${key}`]
        return { x: x(w), value: v ? eurPerLiter(v) : null }
      }),
    },
    {
      id: 'eu',
      label: m.fuel_series_eu(),
      style: 'compare' as const,
      dash: '6 4',
      points: months.map((w) => {
        const v = w[`eu${key}`]
        return { x: x(w), value: v ? eurPerLiter(v) : null }
      }),
    },
  ]
  const date = new Intl.DateTimeFormat('ro-RO', { dateStyle: 'long' }).format(new Date(latest.date))

  return (
    <section aria-labelledby="carburanti" className="mt-16">
      <h2 id="carburanti" className="text-2xl font-bold">
        {m.fuel_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.fuel_note()}</p>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />
      <p className="mt-6 text-sm text-ink-soft">{m.fuel_week({ date })}</p>
      <dl className="mt-2 grid max-w-2xl gap-6 sm:grid-cols-2">
        {[
          { label: m.fuel_petrol(), lei: leiPetrol, eur: latest.roPetrol, eu: latest.euPetrol },
          { label: m.fuel_diesel(), lei: leiDiesel, eur: latest.roDiesel, eu: latest.euDiesel },
        ].map((f) => (
          <div key={f.label} className="border-t-2 border-ink pt-3">
            <dt className="font-bold">{f.label}</dt>
            <dd className="mt-1 text-3xl font-bold tabular-nums">
              {f.lei
                ? m.fuel_lei_l({ value: formatDecimal(f.lei, 2, locale) })
                : m.budget_missing()}
            </dd>
            <dd className="mt-1 text-sm text-ink-soft tabular-nums">
              {f.eur ? eurL(eurPerLiter(f.eur)) : null}
              {f.eu
                ? ` · ${m.fuel_eu_compare({ value: formatDecimal(eurPerLiter(f.eu), 2, locale) })}`
                : null}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        {(['Petrol', 'Diesel'] as const).map((key) => (
          <div key={key}>
            <h3 className="font-bold">{key === 'Petrol' ? m.fuel_petrol() : m.fuel_diesel()}</h3>
            <TrendLine
              ariaLabel={key === 'Petrol' ? m.fuel_chart_petrol() : m.fuel_chart_diesel()}
              series={series(key)}
              format={(v) => eurL(v)}
              yStep={0.25}
              xTicks={yearTicks}
              xFormat={(i) => String(Math.floor(i / 12))}
              hoverTitle={xLabel}
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-soft">{m.fuel_chart_note()}</p>

      <section aria-labelledby="calculator" className="mt-12 max-w-3xl border-t-2 border-ink pt-6">
        <h3 id="calculator" className="text-xl font-bold">
          {m.fuel_calc_title()}
        </h3>
        <p className="mt-1 text-sm text-ink-soft">{m.fuel_calc_note()}</p>
        <form className="mt-6 grid gap-4 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()}>
          <SelectField
            label={m.fuel_calc_fuel()}
            value={fuel}
            onValueChange={(v) => {
              setFuel(v === 'motorina' ? 'motorina' : 'benzina')
              setPrice(null)
            }}
            options={[
              { value: 'benzina', label: m.fuel_petrol() },
              { value: 'motorina', label: m.fuel_diesel() },
            ]}
          />
          <TextField
            label={m.fuel_calc_price()}
            inputMode="decimal"
            value={priceText}
            onValueChange={setPrice}
          />
          <TextField
            label={m.fuel_calc_km()}
            inputMode="decimal"
            value={km}
            onValueChange={setKm}
          />
          <TextField
            label={m.fuel_calc_cons()}
            inputMode="decimal"
            value={cons}
            onValueChange={setCons}
          />
        </form>
        <output className="mt-6 block" aria-live="polite">
          {p && k && c ? (
            <>
              <span className="block text-3xl font-bold tabular-nums">
                {m.fuel_calc_result({ value: formatDecimal(annualCost(k, c, p), 0, locale) })}
              </span>
              <span className="mt-1 block text-ink-soft tabular-nums">
                {m.fuel_calc_month({
                  value: formatDecimal(divideBy12(annualCost(k, c, p)), 0, locale),
                  liters: formatDecimal(annualLiters(k, c), 0, locale),
                })}
              </span>
            </>
          ) : (
            <span className="text-ink-soft">{m.fuel_calc_invalid()}</span>
          )}
        </output>
        <p className="mt-4 text-sm text-ink-soft">{m.fuel_calc_limits()}</p>
      </section>
    </section>
  )
}

/** Împărțire exactă la 12, cu două zecimale (fără virgulă mobilă). */
function divideBy12(v: string): string {
  const [i = '0', f = ''] = v.split('.')
  const cents = BigInt(i + f.padEnd(2, '0').slice(0, 2))
  const q = (cents * 10n + 60n) / 120n // rotunjire la cent
  const s = q.toString().padStart(3, '0')
  return `${s.slice(0, -2)}.${s.slice(-2)}`
}
