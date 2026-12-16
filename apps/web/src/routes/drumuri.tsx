import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { StackedBars } from '../components/charts/stacked-bars'
import { ReportChart } from '../components/report-chart'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { TextField } from '../components/ui/input'
import { SelectField } from '../components/ui/select'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { type Award, byYear, euros, roadsQuery, topWinners, winnerLabel } from '../lib/roads'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/drumuri')({
  loader: ({ context }) => context.queryClient.ensureQueryData(roadsQuery),
  head: () => ({ meta: [{ title: `${m.roads_title()} | ${m.site_name()}` }] }),
  component: RoadsPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'
const TOP = 40

function RoadsPage() {
  const { data } = useSuspenseQuery(roadsQuery)
  const locale = getLocale()
  const heading = m.roads_title()
  const lede = m.roads_lede()
  const [kind, setKind] = useState('toate')
  const [text, setText] = useState('')
  const awards = data?.awards ?? []
  const years = useMemo(() => byYear(awards), [awards])
  const shown = useMemo(() => {
    const q = text.trim().toLocaleLowerCase('ro')
    return awards
      .filter((a) => a.valueEur !== null && !a.framework)
      .filter((a) => kind === 'toate' || a.kind !== null)
      .filter(
        (a) =>
          !q ||
          a.title.toLocaleLowerCase('ro').includes(q) ||
          (a.winner ?? '').toLocaleLowerCase('ro').includes(q),
      )
      .sort((x, y) => (euros(y.valueEur as string) > euros(x.valueEur as string) ? 1 : -1))
      .slice(0, TOP)
  }, [awards, kind, text])
  const winners = useMemo(() => topWinners(awards, 15), [awards])

  if (data === null) {
    return (
      <Shell heading={heading} lede={lede}>
        <p className="mt-10 max-w-prose text-ink-soft">{m.roads_missing()}</p>
      </Shell>
    )
  }
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />

  const eur = (v: bigint | string) => m.roads_eur({ value: formatDecimal(String(v), 0, locale) })
  const first = years[0]?.year
  const last = years.at(-1)?.year
  const motorwayTotal = years.reduce((s, y) => s + y.motorway, 0n)
  const badYears = Object.entries(data.years)
    .filter(([, v]) => v.status !== 'ok')
    .map(([y]) => y)
  const millions = (v: bigint) => Number(v / 1_000_000n)

  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt ?? undefined} />

      <section aria-label={m.roads_title()} className="mt-10 max-w-3xl">
        <p className="font-display text-5xl font-extrabold tabular-nums [font-stretch:78%]">
          {m.roads_bn({ value: formatDecimal(shiftDecimal(String(motorwayTotal), 9), 1, locale) })}
        </p>
        <p className="mt-1 text-ink-soft">
          {m.roads_head_value({ from: String(first), to: String(last) })}
        </p>
        <p className="mt-3 text-ink-soft">
          {m.roads_head_count({ count: formatDecimal(String(awards.length), 0, locale) })}
        </p>
      </section>

      <section aria-labelledby="drumuri-an" className="mt-14">
        <h2 id="drumuri-an" className="text-xl font-bold">
          {m.roads_year_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.roads_year_note()}</p>
        <div className="mt-4 max-w-4xl">
          <StackedBars
            ariaLabel={m.roads_chart_label()}
            data={years.map((y) => ({
              name: String(y.year),
              part: millions(y.motorway),
              rest: millions(y.other),
            }))}
          />
        </div>
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[48rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.roads_col_year()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_motorway()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_other()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_count()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_single()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_framework()}
                </th>
                <th scope="col" className="py-2 text-right">
                  {m.roads_col_missing()}
                </th>
              </tr>
            </thead>
            <tbody>
              {years.map((y) => (
                <tr key={y.year} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {y.year}
                  </th>
                  <td className="py-2 pr-4 text-right">{eur(y.motorway)}</td>
                  <td className="py-2 pr-4 text-right">{eur(y.other)}</td>
                  <td className="py-2 pr-4 text-right">{y.count}</td>
                  <td className="py-2 pr-4 text-right">
                    {m.roads_single_value({
                      single: String(y.singleOffer),
                      total: String(y.withOffers),
                    })}
                  </td>
                  <td className="py-2 pr-4 text-right">{y.framework}</td>
                  <td className="py-2 text-right">{y.missingValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ReportChart kind="tabel" label={m.roads_year_title()} />
      </section>

      <section aria-labelledby="drumuri-top" className="mt-14">
        <h2 id="drumuri-top" className="text-xl font-bold">
          {m.roads_top_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.roads_top_note()}</p>
        <search className="mt-6 grid gap-4 sm:grid-cols-[minmax(16rem,auto)_1fr]">
          <SelectField
            label={m.roads_filter_kind()}
            value={kind}
            onValueChange={setKind}
            options={[
              { value: 'toate', label: m.roads_kind_all() },
              { value: 'autostrada', label: m.roads_kind_motorway() },
            ]}
          />
          <TextField
            type="search"
            label={m.roads_search()}
            value={text}
            onValueChange={setText}
            placeholder={m.roads_search_placeholder()}
          />
        </search>
        {shown.length === 0 ? (
          <p className="mt-6 text-ink-soft">{m.roads_empty_filter()}</p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[56rem] border-collapse text-left">
              <thead>
                <tr className="border-b-2 border-ink">
                  <th scope="col" className="py-2 pr-4">
                    {m.roads_col_year()}
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    {m.roads_col_title()}
                  </th>
                  <th scope="col" className="py-2 pr-4">
                    {m.roads_col_winner()}
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right">
                    {m.roads_col_value()}
                  </th>
                  <th scope="col" className="py-2 text-right">
                    {m.roads_col_offers()}
                  </th>
                </tr>
              </thead>
              <tbody>
                {shown.map((a) => (
                  <AwardRow key={`${a.notice}-${a.lot}-${a.winnerId}`} a={a} eur={eur} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        <ReportChart kind="tabel" label={m.roads_top_title()} />
      </section>

      <section aria-labelledby="drumuri-castigatori" className="mt-14">
        <h2 id="drumuri-castigatori" className="text-xl font-bold">
          {m.roads_winners_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.roads_winners_note()}</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[40rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.roads_col_winner()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.roads_col_contracts()}
                </th>
                <th scope="col" className="py-2 text-right">
                  {m.roads_col_value()}
                </th>
              </tr>
            </thead>
            <tbody>
              {winners.map((w) => (
                <tr key={w.name} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {winnerLabel(w.name)}
                  </th>
                  <td className="py-2 pr-4 text-right">{w.count}</td>
                  <td className="py-2 text-right whitespace-nowrap">{eur(w.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ReportChart kind="tabel" label={m.roads_winners_title()} />
      </section>

      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.roads_limits_title()}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
          <li>{m.roads_limit_1()}</li>
          <li>{m.roads_limit_2()}</li>
          <li>{m.roads_limit_3()}</li>
          <li>{m.roads_limit_4()}</li>
          <li>{m.roads_limit_5({ year: String(last) })}</li>
        </ul>
        {badYears.length ? (
          <p className="mt-3 text-ink-soft">
            {m.roads_years_missing({ years: badYears.join(', ') })}
          </p>
        ) : null}
        <p className="mt-6">
          <Link to="/mobilitate">{m.roads_see_mobility()}</Link>
        </p>
      </aside>
    </Shell>
  )
}

function AwardRow({ a, eur }: { a: Award; eur: (v: string) => string }) {
  return (
    <tr className="border-b border-rule align-top">
      <td className="py-2 pr-4 tabular-nums">{a.year}</td>
      <td className="py-2 pr-4">
        {a.title || m.roads_no_title()}
        {a.url ? (
          <>
            {' '}
            <a href={a.url} target="_blank" rel="noreferrer" className="text-sm text-ink-soft">
              {m.roads_open_ted()}
            </a>
          </>
        ) : null}
      </td>
      <td className="py-2 pr-4">{winnerLabel(a.winner)}</td>
      <td className="py-2 pr-4 text-right whitespace-nowrap tabular-nums">
        {eur(a.valueEur as string)}
      </td>
      <td className="py-2 text-right tabular-nums">{a.offers ?? '–'}</td>
    </tr>
  )
}
