import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { AreaTrend } from '../components/charts/area-trend'
import { TrendLine } from '../components/charts/trend-line'
import { CountryPicker, shownCountries, useCompareCountries } from '../components/country-picker'
import { StateFirms } from '../components/state-firms'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { availableMembers, compareSeries } from '../lib/countries'
import { debtQuery, value } from '../lib/debt'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { stateFirmsQuery } from '../lib/extras'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/datorie')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(debtQuery),
      context.queryClient.ensureQueryData(stateFirmsQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.debt_title()} | ${m.site_name()}` }] }),
  component: DebtPage,
})

function DebtPage() {
  const { data } = useSuspenseQuery(debtQuery)
  const [selected] = useCompareCountries()
  const locale = getLocale()
  if (!data.verified && !PREVIEW) {
    return (
      <Shell>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.debt_unverified_body()}</p>
        </section>
      </Shell>
    )
  }
  const years = data.years.filter((y) => y >= 2000)
  const available = availableMembers(Object.keys(data.series))
  const compare = compareSeries(shownCountries(selected, available))
  const last =
    [...years].reverse().find((y) => value(data, 'RO', 'GD', 'PC_GDP', y) !== null) ??
    (years.at(-1) as number)
  const pct = (v: string) => formatPercent(v, locale, 1)
  const bn = (mil: string) =>
    m.bn_lei({ value: formatDecimal(shiftDecimal(mil.replace('-', ''), 3), 1, locale) })
  const debtPct = value(data, 'RO', 'GD', 'PC_GDP', last)
  const debtLei = value(data, 'RO', 'GD', 'MIO_NAC', last)
  const defPct = value(data, 'RO', 'B9', 'PC_GDP', last)
  const intLei = value(data, 'RO', 'D41PAY', 'MIO_NAC', last)
  const intPct = value(data, 'RO', 'D41PAY', 'PC_GDP', last)
  const euDebt = value(data, 'EU27_2020', 'GD', 'PC_GDP', last)
  const ticks = years.filter((y) => y % 5 === 0)

  const series = (item: string) => [
    {
      id: 'RO',
      label: m.budget_legend_ro(),
      style: 'primary' as const,
      points: years.map((y) => ({ x: y, value: value(data, 'RO', item, 'PC_GDP', y) })),
    },
    ...compare.map((c) => ({
      id: c.geo,
      label: c.label(),
      style: 'compare' as const,
      dash: c.dash,
      points: years.map((y) => ({ x: y, value: value(data, c.geo, item, 'PC_GDP', y) })),
    })),
  ]

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}
      {debtPct && debtLei ? (
        <p className="mt-10 max-w-prose font-display text-2xl font-bold leading-snug [font-stretch:85%]">
          {m.debt_headline({ year: String(last), lei: bn(debtLei), pct: pct(debtPct) })}
          {euDebt ? ` ${m.debt_headline_eu({ pct: pct(euDebt) })}` : ''}
        </p>
      ) : null}
      {defPct || intLei ? (
        <p className="mt-3 max-w-prose text-ink-soft">
          {defPct
            ? m.debt_deficit_line({ year: String(last), pct: pct(defPct.replace('-', '')) })
            : ''}{' '}
          {intLei && intPct ? m.debt_interest_line({ lei: bn(intLei), pct: pct(intPct) }) : ''}
        </p>
      ) : null}

      <CountryPicker available={available} />
      <section aria-labelledby="datorie-grafic" className="mt-12">
        <h2 id="datorie-grafic" className="text-xl font-bold">
          {m.debt_chart_title()}
        </h2>
        <TrendLine
          ariaLabel={m.debt_chart_title()}
          series={series('GD')}
          format={pct}
          xTicks={ticks}
          yStep={20}
        />
      </section>
      <section aria-labelledby="datorie-lei" className="mt-12">
        <h2 id="datorie-lei" className="text-xl font-bold">
          {m.debt_lei_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.debt_lei_desc()}</p>
        <AreaTrend
          ariaLabel={m.debt_lei_title()}
          label={m.debt_lei_series()}
          format={bn}
          scale={1000}
          formatTick={(n) => String(Math.round(n))}
          points={years.map((y) => ({ year: y, value: value(data, 'RO', 'GD', 'MIO_NAC', y) }))}
        />
      </section>
      <section aria-labelledby="deficit-grafic" className="mt-12">
        <h2 id="deficit-grafic" className="text-xl font-bold">
          {m.debt_deficit_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.debt_deficit_note()}</p>
        <TrendLine
          ariaLabel={m.debt_deficit_title()}
          series={series('B9')}
          format={pct}
          xTicks={ticks}
          yStep={2}
          includeZero
        />
      </section>

      <section aria-labelledby="datorie-tabel" className="mt-12">
        <h2 id="datorie-tabel" className="text-xl font-bold">
          {m.debt_table_title()}
        </h2>
        <Table className="mt-4 max-w-3xl">
          <TableHeader>
            <TableRow className="border-b-2 border-ink text-sm">
              <TableHead>{m.loc_year()}</TableHead>
              <TableHead align="right">{m.debt_col_debt()}</TableHead>
              <TableHead align="right">{m.debt_col_balance()}</TableHead>
              <TableHead align="right">{m.debt_col_interest()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {[...years].reverse().map((y) => {
              const d = value(data, 'RO', 'GD', 'MIO_NAC', y)
              const dp = value(data, 'RO', 'GD', 'PC_GDP', y)
              const b = value(data, 'RO', 'B9', 'PC_GDP', y)
              const i = value(data, 'RO', 'D41PAY', 'MIO_NAC', y)
              return (
                <TableRow key={y} className="border-b border-rule">
                  <TableHead scope="row">{y}</TableHead>
                  <TableCell align="right">
                    {d ? bn(d) : '–'}
                    {dp ? <span className="ml-2 text-sm text-ink-soft">{pct(dp)}</span> : null}
                  </TableCell>
                  <TableCell align="right">{b ? pct(b) : '–'}</TableCell>
                  <TableCell align="right">{i ? bn(i) : '–'}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </section>

      <StateFirms />

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.debt_source()}</p>
          <p className="mt-2 break-all text-sm text-ink-soft">
            {m.budget_source_hash({ hash: data.sha256 })}
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.debt_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.debt_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.debt_lede()}</p>
      <p className="mt-2 max-w-prose text-sm text-ink-soft">{m.years_note()}</p>
      {children}
    </div>
  )
}
