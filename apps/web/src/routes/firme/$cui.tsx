import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { formatDecimal, shiftDecimal } from '../../lib/decimal'
import { type Party, winnerQuery } from '../../lib/procurement'
import { m } from '../../paraglide/messages.js'
import { getLocale } from '../../paraglide/runtime.js'

export const Route = createFileRoute('/firme/$cui')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(winnerQuery(params.cui)),
  head: () => ({ meta: [{ title: `${m.firm_title_generic()} | ${m.site_name()}` }] }),
  component: FirmPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function FirmPage() {
  const { cui } = Route.useParams()
  const { data } = useSuspenseQuery(winnerQuery(cui))
  const locale = getLocale()
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const who = (p: Party) => p.name ?? m.proc_cui_only({ cui: p.cui ?? '' })

  if (!data) {
    return (
      <Shell title={m.firm_title_generic()}>
        <p className="mt-6 max-w-prose">{m.firm_not_found({ cui })}</p>
      </Shell>
    )
  }
  if (!data.verified && !PREVIEW) {
    return (
      <Shell title={who(data.party)}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.proc_unverified_body()}</p>
        </section>
      </Shell>
    )
  }
  const amount = (value: string, currency: string) => {
    const cur = currency === 'RON' ? 'lei' : currency
    const digits = (value.split('.')[0] ?? '').length
    if (digits > 9)
      return m.proc_bn({ value: formatDecimal(shiftDecimal(value, 9), 1, locale), cur })
    if (digits > 6)
      return m.proc_mil({ value: formatDecimal(shiftDecimal(value, 6), 1, locale), cur })
    return m.proc_amount({ value: formatDecimal(value, 0, locale), cur })
  }
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })

  return (
    <Shell title={who(data.party)}>
      <p className="mt-2 text-lg text-ink-soft">{m.firm_cui({ cui })}</p>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <p className="mt-10 max-w-prose font-display text-2xl font-bold leading-snug [font-stretch:85%]">
        {m.firm_summary({
          total: nf.format(data.total),
          buyers: nf.format(data.buyersTotal),
        })}
      </p>
      {data.shared ? (
        <p className="mt-2 max-w-prose text-ink-soft">
          {m.firm_shared({ shared: nf.format(data.shared) })}
        </p>
      ) : null}

      <div className="mt-12 grid gap-12 md:grid-cols-2">
        <section aria-labelledby="ani">
          <h2 id="ani" className="text-xl font-bold">
            {m.firm_by_year()}
          </h2>
          <table className="mt-4 w-full border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink text-sm">
                <th scope="col" className="py-2 pr-4">
                  {m.loc_year()}
                </th>
                <th scope="col" className="py-2 text-right">
                  {m.proc_col_notices()}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.years.map(([y, n]) => (
                <tr key={y} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4">
                    <Link to="/achizitii" search={{ an: y, castigator: cui, vedere: 'anunturi' }}>
                      {y}
                    </Link>
                  </th>
                  <td className="py-2 text-right">{nf.format(n)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
        <section aria-labelledby="cumparatori">
          <h2 id="cumparatori" className="text-xl font-bold">
            {m.firm_buyers()}
          </h2>
          <ol className="mt-4">
            {data.buyers.map((b) => (
              <li
                key={b.cui ?? b.name}
                className="flex justify-between gap-4 border-b border-rule py-2"
              >
                <span>
                  {b.cui ? (
                    <Link to="/institutii/$cui" params={{ cui: b.cui }}>
                      {who(b)}
                    </Link>
                  ) : (
                    who(b)
                  )}
                </span>
                <span className="tabular-nums">{nf.format(b.count)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section aria-labelledby="recente" className="mt-14">
        <h2 id="recente" className="text-xl font-bold">
          {m.firm_recent()}
        </h2>
        <ol className="mt-3 border-t-2 border-ink">
          {data.recent.map((n) => (
            <li
              key={n.pub}
              className="grid gap-1 border-b border-rule py-3 sm:grid-cols-[9rem_1fr_auto] sm:gap-6"
            >
              <span className="text-sm text-ink-soft tabular-nums">{fmtDate(n.date)}</span>
              <div>
                <p className="font-bold">{n.buyers.map(who).join('; ')}</p>
                <p className="text-sm text-ink-soft">
                  {n.winners.length > 1
                    ? m.firm_with_others({ count: nf.format(n.winners.length - 1) })
                    : null}{' '}
                  <a
                    href={`https://ted.europa.eu/${locale === 'ro' ? 'ro' : 'en'}/notice/-/detail/${n.pub}`}
                    rel="noopener"
                  >
                    {m.proc_open_ted()} {n.pub}
                  </a>
                </p>
              </div>
              <div className="text-right text-sm tabular-nums text-ink-soft">
                {n.frameworkValue && n.frameworkCurrency
                  ? m.proc_framework_short({
                      value: amount(n.frameworkValue, n.frameworkCurrency),
                    })
                  : n.value && n.currency
                    ? m.firm_notice_value({ value: amount(n.value, n.currency) })
                    : m.proc_value_missing()}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.firm_limits()}</p>
      </aside>
    </Shell>
  )
}

function Shell({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <p className="text-sm">
        <Link to="/achizitii" search={{ vedere: 'castigatori' }}>
          {m.firm_back()}
        </Link>
      </p>
      <h1 className="mt-2 text-3xl font-extrabold [font-stretch:80%]">{title}</h1>
      {children}
    </div>
  )
}
