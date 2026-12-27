import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { longDate } from '../lib/dates'
import { formatDecimal, formatPercent } from '../lib/decimal'
import {
  type CURRENT_ORDER,
  currentRo,
  euTotal,
  FUND_ORDER,
  fundsQuery,
  rowOf,
  shareOfTotal,
} from '../lib/funds'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/fonduri')({
  loader: ({ context }) => context.queryClient.ensureQueryData(fundsQuery),
  head: () => ({ meta: [{ title: `${m.funds_title()} | ${m.site_name()}` }] }),
  component: FundsPage,
})

const fundName: Record<(typeof FUND_ORDER)[number], () => string> = {
  ERDF: m.funds_ERDF,
  CF: m.funds_CF,
  ESF: m.funds_ESF,
  YEI: m.funds_YEI,
  EAFRD: m.funds_EAFRD,
  EMFF: m.funds_EMFF,
}

const currentName: Record<(typeof CURRENT_ORDER)[number], () => string> = {
  ERDF: m.funds_ERDF,
  CF: m.funds_CF,
  'ESF+': m.funds_ESFP,
  JTF: m.funds_JTF,
  EAFRD: m.funds_EAFRD,
  EMFAF: m.funds_EMFAF,
  AMIF: m.funds_AMIF,
  BMVI: m.funds_BMVI,
  ISF: m.funds_ISF,
}

function FundsPage() {
  const { data } = useSuspenseQuery(fundsQuery)
  const locale = getLocale()
  const heading = m.funds_title()
  const lede = m.funds_lede()
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />
  const eur = (v: string | null) =>
    v === null ? m.budget_missing() : m.funds_eur({ value: formatDecimal(v, 0, locale) })
  const ro = FUND_ORDER.flatMap((f) => {
    const row = rowOf(data, 'RO', f)
    return row ? [{ fund: f, row }] : []
  })
  const current = currentRo(data)
  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />
      {data.current && current.length ? (
        <section aria-labelledby="f-now" className="mt-12">
          <h2 id="f-now" className="text-xl font-bold">
            {m.funds_now_title()}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">
            {m.funds_now_note({ year: data.current.year })}
          </p>
          <div className="mt-4 overflow-x-auto">
            <Table className="min-w-[36rem]">
              <TableHeader>
                <TableRow className="border-b-2 border-ink">
                  <TableHead>{m.funds_col_fund()}</TableHead>
                  <TableHead align="right">{m.funds_col_eu()}</TableHead>
                  <TableHead align="right">{m.funds_col_paid()}</TableHead>
                  <TableHead align="right">{m.funds_col_rate()}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {current.map((r) => {
                  const rate = shareOfTotal(r.paid, r.planned)
                  return (
                    <TableRow key={r.fund} className="border-b border-rule">
                      <TableHead scope="row" className="font-normal">
                        {currentName[r.fund]()}
                      </TableHead>
                      <TableCell align="right">{eur(r.planned)}</TableCell>
                      <TableCell align="right">{eur(r.paid)}</TableCell>
                      <TableCell align="right">
                        {rate === null ? m.budget_missing() : formatPercent(rate, locale, 1)}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}
      {ro.length === 0 ? (
        <p className="mt-10 text-ink-soft">{m.soc_chart_missing()}</p>
      ) : (
        <>
          <section aria-labelledby="f-ro" className="mt-12">
            <h2 id="f-ro" className="text-xl font-bold">
              {m.funds_ro_title()}
            </h2>
            <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.funds_ro_note()}</p>
            <div className="mt-4 overflow-x-auto">
              <Table className="min-w-[46rem]">
                <TableHeader>
                  <TableRow className="border-b-2 border-ink">
                    <TableHead>{m.funds_col_fund()}</TableHead>
                    <TableHead align="right">{m.funds_col_eu()}</TableHead>
                    <TableHead align="right">{m.funds_col_plan()}</TableHead>
                    <TableHead align="right">{m.funds_col_spent()}</TableHead>
                    <TableHead align="right">{m.funds_col_date()}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {ro.map(({ fund, row }) => (
                    <TableRow key={fund} className="border-b border-rule">
                      <TableHead scope="row" className="font-normal">
                        {fundName[fund]()}
                      </TableHead>
                      <TableCell align="right">{eur(row.eu_amount)}</TableCell>
                      <TableCell align="right">{eur(row.total_amount)}</TableCell>
                      <TableCell align="right">{eur(row.total_eligible_expenditure)}</TableCell>
                      <TableCell align="right">
                        {row.referenceDate ? longDate(row.referenceDate) : m.budget_missing()}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <p className="mt-3 max-w-prose text-sm text-ink-soft">{m.funds_ref()}</p>
          </section>
          <section aria-labelledby="f-share" className="mt-14">
            <h2 id="f-share" className="text-xl font-bold">
              {m.funds_share_title()}
            </h2>
            <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.funds_share_note()}</p>
            <ul className="mt-4 grid max-w-xl list-none gap-2 p-0">
              {ro.map(({ fund, row }) => {
                const share = shareOfTotal(row.eu_amount, euTotal(data, fund, 'eu_amount'))
                return (
                  <li key={fund} className="flex justify-between border-b border-rule py-2">
                    <span>{fundName[fund]()}</span>
                    <span className="font-bold tabular-nums">
                      {share === null ? m.budget_missing() : formatPercent(share, locale, 1)}
                    </span>
                  </li>
                )
              })}
            </ul>
          </section>
        </>
      )}
      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.funds_source()}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.funds_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}
