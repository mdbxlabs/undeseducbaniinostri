import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { formatDecimal, formatPercent } from '../lib/decimal'
import { euTotal, FUND_ORDER, fundsQuery, rowOf, shareOfTotal } from '../lib/funds'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/fonduri')({
  loader: ({ context }) => context.queryClient.ensureQueryData(fundsQuery),
  head: () => ({ meta: [{ title: `${m.funds_title()} | ${m.site_name()}` }] }),
  component: FundsPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

const fundName: Record<(typeof FUND_ORDER)[number], () => string> = {
  ERDF: m.funds_ERDF,
  CF: m.funds_CF,
  ESF: m.funds_ESF,
  YEI: m.funds_YEI,
  EAFRD: m.funds_EAFRD,
  EMFF: m.funds_EMFF,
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
  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />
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
              <table className="w-full min-w-[46rem] border-collapse text-left tabular-nums">
                <thead>
                  <tr className="border-b-2 border-ink">
                    <th scope="col" className="py-2 pr-4">
                      {m.funds_col_fund()}
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right">
                      {m.funds_col_eu()}
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right">
                      {m.funds_col_plan()}
                    </th>
                    <th scope="col" className="py-2 pr-4 text-right">
                      {m.funds_col_spent()}
                    </th>
                    <th scope="col" className="py-2 text-right">
                      {m.funds_col_date()}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ro.map(({ fund, row }) => (
                    <tr key={fund} className="border-b border-rule">
                      <th scope="row" className="py-2 pr-4 font-normal">
                        {fundName[fund]()}
                      </th>
                      <td className="py-2 pr-4 text-right">{eur(row.eu_amount)}</td>
                      <td className="py-2 pr-4 text-right">{eur(row.total_amount)}</td>
                      <td className="py-2 pr-4 text-right">
                        {eur(row.total_eligible_expenditure)}
                      </td>
                      <td className="py-2 text-right">{row.referenceDate ?? m.budget_missing()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
