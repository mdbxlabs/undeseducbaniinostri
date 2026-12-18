import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { SplitBars, type SplitRow } from '../components/charts/split-bars'
import { Treemap } from '../components/charts/treemap'
import { TrendLine } from '../components/charts/trend-line'
import { CountryPicker, shownCountries, useCompareCountries } from '../components/country-picker'
import { Collapsible } from '../components/ui/collapsible'
import { SelectField } from '../components/ui/select'
import { type CofogData, cell, cofogQuery, DIVISIONS, type Division } from '../lib/cofog'
import { availableMembers, compareSeries } from '../lib/countries'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const searchSchema = z.object({
  an: z.number().int().optional().catch(undefined),
  tari: z.string().optional().catch(undefined),
})

export const Route = createFileRoute('/buget')({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(cofogQuery),
  head: () => ({ meta: [{ title: `${m.budget_title()} | ${m.site_name()}` }] }),
  component: BudgetPage,
})

const EU = 'EU27_2020'

const labels: Record<Division, [() => string, () => string]> = {
  GF01: [m.cofog_GF01, m.cofog_GF01_desc],
  GF02: [m.cofog_GF02, m.cofog_GF02_desc],
  GF03: [m.cofog_GF03, m.cofog_GF03_desc],
  GF04: [m.cofog_GF04, m.cofog_GF04_desc],
  GF05: [m.cofog_GF05, m.cofog_GF05_desc],
  GF06: [m.cofog_GF06, m.cofog_GF06_desc],
  GF07: [m.cofog_GF07, m.cofog_GF07_desc],
  GF08: [m.cofog_GF08, m.cofog_GF08_desc],
  GF09: [m.cofog_GF09, m.cofog_GF09_desc],
  GF10: [m.cofog_GF10, m.cofog_GF10_desc],
}

// Cifrele apar public doar după verificarea umană a sursei (docs/PRINCIPII.md).
const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function BudgetPage() {
  const { data } = useSuspenseQuery(cofogQuery)
  const { an } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const [selected] = useCompareCountries()
  const locale = getLocale()

  const latest = data.years[data.years.length - 1]
  const year = an !== undefined && data.years.includes(an) ? an : latest

  if (!data.verified && !PREVIEW) {
    return (
      <Shell>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.budget_unverified_body()}</p>
        </section>
      </Shell>
    )
  }
  if (year === undefined) return <Shell />

  const hasEu = data.geos.includes(EU)
  const available = availableMembers(data.geos)
  const others = compareSeries(shownCountries(selected, available)).slice(1)
  const pct = (v: string) => formatPercent(v, locale)
  const total = cell(data, 'RO', year, 'TOTAL', 'PC_GDP')
  const euTotal = hasEu ? cell(data, EU, year, 'TOTAL', 'PC_GDP') : null

  const rows: SplitRow[] = DIVISIONS.map((code) => {
    const share = cell(data, 'RO', year, code, 'PC_TOT')
    const gdp = cell(data, 'RO', year, code, 'PC_GDP')
    const amount = cell(data, 'RO', year, code, 'MIO_NAC')
    const eu = hasEu ? cell(data, EU, year, code, 'PC_TOT') : null
    const [label, desc] = labels[code]
    const candidates: (string | null)[] = [
      gdp ? m.budget_tooltip_gdp({ value: pct(gdp) }) : null,
      amount
        ? m.budget_tooltip_amount({ value: formatDecimal(shiftDecimal(amount, 3), 1, locale) })
        : null,
      eu ? m.budget_tooltip_eu({ value: pct(eu) }) : null,
    ]
    const details = candidates.filter((d): d is string => d !== null)
    return {
      code,
      label: label(),
      description: desc(),
      share,
      compare: eu,
      details,
      shareText: share ? pct(share) : '',
    }
  }).sort((a, b) => Number(b.share ?? -1) - Number(a.share ?? -1))

  const max = Math.max(...rows.flatMap((r) => [Number(r.share ?? 0), Number(r.compare ?? 0)]))
  const trendYears = data.years

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
        {total ? (
          <p className="max-w-[30ch] font-display text-2xl font-bold leading-snug [font-stretch:85%]">
            {m.budget_headline({ year: String(year), share: pct(total) })}{' '}
            {euTotal ? (
              <span className="text-ink-soft">{m.budget_headline_eu({ share: pct(euTotal) })}</span>
            ) : null}
          </p>
        ) : null}
        <SelectField
          inline
          label={m.budget_year_label()}
          value={String(year)}
          onValueChange={(v) => navigate({ search: { an: Number(v) } })}
          options={[...data.years].reverse().map((y) => ({ value: String(y), label: String(y) }))}
        />
      </div>

      <section aria-labelledby="impartire" className="mt-14">
        <h2 id="impartire" className="text-xl font-bold">
          {m.budget_split_title({ year: String(year) })}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          {hasEu ? m.budget_split_note() : m.budget_split_note_ro_only()}
        </p>
        <h3 className="mt-8 text-lg font-bold">{m.budget_treemap_title()}</h3>
        <p className="mt-1 text-sm text-ink-soft">{m.treemap_hint()}</p>
        <Treemap
          ariaLabel={m.budget_treemap_title()}
          items={rows.flatMap((r) =>
            r.share
              ? [{ id: r.code, label: r.label, value: Number(r.share), text: r.shareText }]
              : [],
          )}
        />
        <SplitBars
          rows={rows}
          max={max}
          compareLabel={m.budget_legend_eu()}
          missingLabel={m.budget_missing()}
        />
        <BudgetTable data={data} year={year} hasEu={hasEu} />
      </section>

      <section aria-labelledby="evolutie" className="mt-16">
        <h2 id="evolutie" className="text-xl font-bold">
          {m.budget_trend_title({
            from: String(trendYears[0]),
            to: String(trendYears[trendYears.length - 1]),
          })}
        </h2>
        <TrendLine
          ariaLabel={m.budget_trend_title({
            from: String(trendYears[0]),
            to: String(trendYears[trendYears.length - 1]),
          })}
          format={pct}
          series={[
            {
              id: 'RO',
              label: m.budget_legend_ro(),
              style: 'primary',
              points: trendYears.map((y) => ({
                x: y,
                value: cell(data, 'RO', y, 'TOTAL', 'PC_GDP'),
              })),
            },
            ...(hasEu
              ? [
                  {
                    id: EU,
                    label: m.budget_legend_eu(),
                    style: 'compare' as const,
                    points: trendYears.map((y) => ({
                      x: y,
                      value: cell(data, EU, y, 'TOTAL', 'PC_GDP'),
                    })),
                  },
                ]
              : []),
            ...others.map((c) => ({
              id: c.geo,
              label: c.label(),
              style: 'compare' as const,
              dash: c.dash,
              points: trendYears.map((y) => ({
                x: y,
                value: cell(data, c.geo, y, 'TOTAL', 'PC_GDP'),
              })),
            })),
          ]}
        />
        <CountryPicker available={available} />
      </section>

      <SourceNote data={data} />
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.budget_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.budget_lede()}</p>
      {children}
    </div>
  )
}

function BudgetTable({ data, year, hasEu }: { data: CofogData; year: number; hasEu: boolean }) {
  const locale = getLocale()
  const show = (v: string | null, digits: number) =>
    v === null ? m.budget_missing() : formatDecimal(v, digits, locale)
  return (
    <Collapsible title={m.budget_table_toggle()} className="mt-6">
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse text-left text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2 pr-4">
                {m.budget_col_function()}
              </th>
              <th scope="col" className="py-2 pr-4 text-right">
                {m.budget_col_share()}
              </th>
              <th scope="col" className="py-2 pr-4 text-right">
                {m.budget_col_gdp()}
              </th>
              <th scope="col" className="py-2 pr-4 text-right">
                {m.budget_col_amount()}
              </th>
              {hasEu ? (
                <th scope="col" className="py-2 text-right">
                  {m.budget_col_eu_share()}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {(['TOTAL', ...DIVISIONS] as const).map((code) => {
              const amount = cell(data, 'RO', year, code, 'MIO_NAC')
              return (
                <tr key={code} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {code === 'TOTAL' ? m.cofog_TOTAL() : labels[code][0]()}
                  </th>
                  <td className="py-2 pr-4 text-right">
                    {show(cell(data, 'RO', year, code, 'PC_TOT'), 1)}
                  </td>
                  <td className="py-2 pr-4 text-right">
                    {show(cell(data, 'RO', year, code, 'PC_GDP'), 1)}
                  </td>
                  <td className="py-2 pr-4 text-right">
                    {amount === null ? m.budget_missing() : show(shiftDecimal(amount, 3), 1)}
                  </td>
                  {hasEu ? (
                    <td className="py-2 text-right">
                      {show(cell(data, EU, year, code, 'PC_TOT'), 1)}
                    </td>
                  ) : null}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </Collapsible>
  )
}

function SourceNote({ data }: { data: CofogData }) {
  const locale = getLocale()
  const date = new Date(data.meta.fetchedAt).toLocaleDateString(
    locale === 'ro' ? 'ro-RO' : 'en-GB',
    {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    },
  )
  return (
    <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
      <div>
        <h2 className="text-lg font-bold">{m.budget_source_title()}</h2>
        <p className="mt-2 text-ink-soft">
          {m.budget_source_body({ date, license: data.meta.license })}
        </p>
        <p className="mt-2 break-all text-sm text-ink-soft">
          {m.budget_source_hash({ hash: data.meta.sha256 })}
        </p>
        <p className="mt-2">
          <a href="https://ec.europa.eu/eurostat/databrowser/view/gov_10a_exp/default/table">
            {m.budget_source_open()}
          </a>
        </p>
      </div>
      <div>
        <h2 className="text-lg font-bold">{m.budget_limits_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.budget_limits_body()}</p>
      </div>
    </aside>
  )
}
