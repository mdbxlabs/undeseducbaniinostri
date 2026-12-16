import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { TrendLine } from '../components/charts/trend-line'
import { CountryPicker, shownCountries, useCompareCountries } from '../components/country-picker'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { Collapsible } from '../components/ui/collapsible'
import { availableMembers, compareSeries } from '../lib/countries'
import { formatPercent } from '../lib/decimal'
import {
  monthsBetween,
  periodLabel,
  type RecentSeries,
  recentQuery,
  recentValue,
} from '../lib/recent'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/recente')({
  loader: ({ context }) => context.queryClient.ensureQueryData(recentQuery),
  head: () => ({ meta: [{ title: `${m.rec_title()} | ${m.site_name()}` }] }),
  component: RecentPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

const title: Record<string, () => string> = {
  inflatie_lunara: m.rec_inflatie_lunara_title,
  somaj_lunar: m.rec_somaj_lunar_title,
  pib_trimestrial: m.rec_pib_trimestrial_title,
  salarii_pe_ora: m.rec_salarii_pe_ora_title,
}
const note: Record<string, () => string> = {
  inflatie_lunara: m.rec_inflatie_lunara_note,
  somaj_lunar: m.rec_somaj_lunar_note,
  pib_trimestrial: m.rec_pib_trimestrial_note,
  salarii_pe_ora: m.rec_salarii_pe_ora_note,
}

function RecentPage() {
  const { data } = useSuspenseQuery(recentQuery)
  const [selected] = useCompareCountries()
  const heading = m.rec_title()
  const lede = m.rec_lede()
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />
  const available = availableMembers(data.series.flatMap((s) => Object.keys(s.series)))
  const compare = compareSeries(shownCountries(selected, available))
  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner
        verified={data.verified}
        fetchedAt={data.series
          .map((s) => s.fetchedAt)
          .sort()
          .at(-1)}
      />
      <CountryPicker available={available} />
      {data.series.length === 0 ? (
        <p className="mt-10 text-ink-soft">{m.soc_chart_missing()}</p>
      ) : null}
      {data.series.map((s) => (
        <Section key={s.id} s={s} compare={compare} />
      ))}
      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.rec_source()}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.rec_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Section({ s, compare }: { s: RecentSeries; compare: ReturnType<typeof compareSeries> }) {
  const locale = getLocale()
  const pct = (v: string) => formatPercent(v, locale, 1)
  const id = `rec-${s.id}`
  const idx = new Map(s.periods.map((p, i) => [p, i]))
  const ro = recentValue(s, 'RO', s.lastPeriod)
  const eu = recentValue(s, 'EU27_2020', s.lastPeriod)
  // Decalajul se măsoară față de data descărcării, nu față de cea a actualizării Eurostat.
  const lag = monthsBetween(s.lastPeriod, s.fetchedAt.slice(0, 7))
  const labelAt = (i: number) => periodLabel(s.periods[i] ?? '')
  const step = Math.max(1, Math.ceil(s.periods.length / 6))
  return (
    <section aria-labelledby={id} className="mt-14">
      <h2 id={id} className="text-xl font-bold">
        {title[s.id]?.() ?? s.id}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{note[s.id]?.()}</p>
      {ro !== null ? (
        <p className="mt-4 font-display text-xl font-bold [font-stretch:85%]">
          {eu !== null
            ? m.rec_headline({ period: periodLabel(s.lastPeriod), ro: pct(ro), eu: pct(eu) })
            : m.rec_headline_no_eu({ period: periodLabel(s.lastPeriod), ro: pct(ro) })}
        </p>
      ) : null}
      <p className="mt-1 text-sm text-ink-soft">
        {m.rec_fresh({
          updated: (s.updated ?? s.fetchedAt).slice(0, 10),
          lag: String(lag),
        })}
      </p>
      <TrendLine
        ariaLabel={title[s.id]?.() ?? s.id}
        format={pct}
        xFormat={(i) => labelAt(i)}
        hoverTitle={(i) => labelAt(i)}
        xTicks={s.periods.map((_, i) => i).filter((i) => i % step === 0)}
        yStep={2}
        includeZero
        series={[
          {
            id: 'RO',
            label: m.budget_legend_ro(),
            style: 'primary',
            points: s.periods.map((p) => ({
              x: idx.get(p) as number,
              value: recentValue(s, 'RO', p),
            })),
          },
          ...compare.map((c) => ({
            id: c.geo,
            label: c.label(),
            style: 'compare' as const,
            dash: c.dash,
            points: s.periods.map((p) => ({
              x: idx.get(p) as number,
              value: recentValue(s, c.geo, p),
            })),
          })),
        ]}
      />
      <Collapsible title={m.soc_table_toggle()} className="mt-4">
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.rec_col_period()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.budget_legend_ro()}
                </th>
                {compare.map((c) => (
                  <th key={c.geo} scope="col" className="py-2 pr-4 text-right">
                    {c.label()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...s.periods].reverse().map((p) => (
                <tr key={p} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4">
                    {periodLabel(p)}
                  </th>
                  <td className="py-2 pr-4 text-right">
                    {recentValue(s, 'RO', p) ? pct(recentValue(s, 'RO', p) as string) : '–'}
                  </td>
                  {compare.map((c) => {
                    const v = recentValue(s, c.geo, p)
                    return (
                      <td key={c.geo} className="py-2 pr-4 text-right">
                        {v ? pct(v) : '–'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Collapsible>
    </section>
  )
}
