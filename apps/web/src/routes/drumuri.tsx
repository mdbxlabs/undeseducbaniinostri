import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMemo, useState } from 'react'
import { StackedBars } from '../components/charts/stacked-bars'
import { ReportChart } from '../components/report-chart'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { TextField } from '../components/ui/input'
import { SelectField } from '../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { PREVIEW } from '../lib/preview'
import {
  type Award,
  type RoadKind,
  roadsAwardsQuery,
  roadsViewQuery,
  TOP,
  topAwards,
  winnerLabel,
} from '../lib/roads'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/drumuri')({
  loader: ({ context }) => context.queryClient.ensureQueryData(roadsViewQuery),
  head: () => ({ meta: [{ title: `${m.roads_title()} | ${m.site_name()}` }] }),
  component: RoadsPage,
})

function RoadsPage() {
  const { data } = useSuspenseQuery(roadsViewQuery)
  const locale = getLocale()
  const heading = m.roads_title()
  const lede = m.roads_lede()
  const [kind, setKind] = useState<RoadKind>('toate')
  const [text, setText] = useState('')
  const searching = text.trim().length > 0
  // Fără text, primele rânduri vin gata calculate din HTML; căutarea după text descarcă setul întreg.
  const full = useQuery({ ...roadsAwardsQuery, enabled: searching })
  const shown = useMemo(() => {
    if (!data) return []
    if (!searching) return data.top[kind]
    return full.data ? topAwards(full.data, kind, text, TOP) : data.top[kind]
  }, [data, full.data, kind, searching, text])
  const loadingFull = searching && full.isPending
  const years = useMemo(
    () =>
      (data?.yearSums ?? []).map((y) => ({
        ...y,
        motorway: BigInt(y.motorway),
        other: BigInt(y.other),
      })),
    [data],
  )
  const winners = data?.winners ?? []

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
          {m.roads_head_count({ count: formatDecimal(String(data.count), 0, locale) })}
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
          <Table className="min-w-[48rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.roads_col_year()}</TableHead>
                <TableHead align="right">{m.roads_col_motorway()}</TableHead>
                <TableHead align="right">{m.roads_col_other()}</TableHead>
                <TableHead align="right">{m.roads_col_count()}</TableHead>
                <TableHead align="right">{m.roads_col_single()}</TableHead>
                <TableHead align="right">{m.roads_col_framework()}</TableHead>
                <TableHead align="right">{m.roads_col_missing()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {years.map((y) => (
                <TableRow key={y.year} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {y.year}
                  </TableHead>
                  <TableCell align="right">{eur(y.motorway)}</TableCell>
                  <TableCell align="right">{eur(y.other)}</TableCell>
                  <TableCell align="right">{y.count}</TableCell>
                  <TableCell align="right">
                    {m.roads_single_value({
                      single: String(y.singleOffer),
                      total: String(y.withOffers),
                    })}
                  </TableCell>
                  <TableCell align="right">{y.framework}</TableCell>
                  <TableCell align="right">{y.missingValue}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
            onValueChange={(v) => setKind(v as RoadKind)}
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
        {loadingFull ? (
          <p className="mt-6 text-sm text-ink-soft" role="status">
            {m.roads_search_loading()}
          </p>
        ) : null}
        {shown.length === 0 && !loadingFull ? (
          <p className="mt-6 text-ink-soft">{m.roads_empty_filter()}</p>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <Table className="min-w-[56rem]">
              <TableHeader>
                <TableRow className="border-b-2 border-ink">
                  <TableHead>{m.roads_col_year()}</TableHead>
                  <TableHead>{m.roads_col_title()}</TableHead>
                  <TableHead>{m.roads_col_winner()}</TableHead>
                  <TableHead align="right">{m.roads_col_value()}</TableHead>
                  <TableHead align="right">{m.roads_col_offers()}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((a) => (
                  <AwardRow key={`${a.notice}-${a.lot}-${a.winnerId}-${a.title}`} a={a} eur={eur} />
                ))}
              </TableBody>
            </Table>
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
          <Table className="min-w-[40rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.roads_col_winner()}</TableHead>
                <TableHead align="right">{m.roads_col_contracts()}</TableHead>
                <TableHead align="right">{m.roads_col_value()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {winners.map((w) => (
                <TableRow key={w.id} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {winnerLabel(w.name)}
                  </TableHead>
                  <TableCell align="right">{w.count}</TableCell>
                  <TableCell className="whitespace-nowrap" align="right">
                    {eur(w.total)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
    <TableRow className="border-b border-rule align-top">
      <TableCell className="tabular-nums">{a.year}</TableCell>
      <TableCell>
        {a.title || m.roads_no_title()}
        {a.url ? (
          <>
            {' '}
            <a href={a.url} target="_blank" rel="noreferrer" className="text-sm text-ink-soft">
              {m.roads_open_ted()}
            </a>
          </>
        ) : null}
      </TableCell>
      <TableCell>{winnerLabel(a.winner)}</TableCell>
      <TableCell className="whitespace-nowrap tabular-nums" align="right">
        {eur(a.valueEur as string)}
      </TableCell>
      <TableCell className="tabular-nums" align="right">
        {a.offers ?? '–'}
      </TableCell>
    </TableRow>
  )
}
