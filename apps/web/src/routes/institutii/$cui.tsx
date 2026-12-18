import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { formatDecimal, shiftDecimal } from '../../lib/decimal'
import { entityQuery } from '../../lib/entities'
import type { Party } from '../../lib/procurement'
import { m } from '../../paraglide/messages.js'
import { getLocale } from '../../paraglide/runtime.js'

export const Route = createFileRoute('/institutii/$cui')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(entityQuery(params.cui)),
  head: () => ({ meta: [{ title: `${m.inst_title()} | ${m.site_name()}` }] }),
  component: EntityPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function EntityPage() {
  const { cui } = Route.useParams()
  const { data } = useSuspenseQuery(entityQuery(cui))
  const locale = getLocale()
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const who = (p: Party) => p.name ?? m.proc_cui_only({ cui: p.cui ?? '' })
  const money = (lei: string) =>
    (lei.split('.')[0] ?? '').length > 9
      ? m.bn_lei({ value: formatDecimal(shiftDecimal(lei, 9), 2, locale) })
      : m.mil_lei({ value: formatDecimal(shiftDecimal(lei, 6), 1, locale) })

  if (!data) {
    return (
      <Shell title={m.inst_title()}>
        <p className="mt-6 max-w-prose">{m.inst_not_found({ cui })}</p>
      </Shell>
    )
  }
  const e = data.entity
  if (!data.verified && !PREVIEW) {
    return (
      <Shell title={e.name}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.inst_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  return (
    <Shell title={e.name}>
      <p className="mt-2 text-lg text-ink-soft">
        {m.inst_profile_lede({ cui: e.cui, place: e.uat ? `${e.uat}, ${e.county}` : e.county })}
      </p>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}
      <p className="mt-6 max-w-prose">
        {e.parentCui && e.parentCui !== e.cui ? (
          <>
            {m.inst_profile_parent()}{' '}
            <Link to="/institutii/$cui" params={{ cui: e.parentCui }}>
              {e.parentName ?? e.parentCui}
            </Link>
            .
          </>
        ) : (
          m.inst_profile_is_parent()
        )}
      </p>

      {data.locality ? (
        <section aria-labelledby="buget" className="mt-12 max-w-prose border-l-4 border-stamp pl-5">
          <h2 id="buget" className="text-xl font-bold">
            {m.inst_profile_budget_title()}
          </h2>
          <p className="mt-2">
            {data.locality.spending
              ? m.inst_profile_budget({
                  year: data.locality.year,
                  spending: money(data.locality.spending),
                  perCapita: data.locality.perCapita
                    ? formatDecimal(data.locality.perCapita, 0, locale)
                    : '–',
                })
              : m.budget_missing()}{' '}
            <Link to="/localitati/$id" params={{ id: data.locality.id }}>
              {m.inst_profile_budget_link({ name: data.locality.name })}
            </Link>
          </p>
        </section>
      ) : null}

      {data.procurement.length ? (
        <section aria-labelledby="achizitii" className="mt-12 grid gap-12 md:grid-cols-2">
          <div>
            <h2 id="achizitii" className="text-xl font-bold">
              {m.inst_profile_procurement()}
            </h2>
            <table className="mt-4 w-full border-collapse text-left tabular-nums">
              <thead>
                <tr className="border-b-2 border-ink text-sm">
                  <th scope="col" className="py-2 pr-4">
                    {m.loc_year()}
                  </th>
                  <th scope="col" className="py-2 pr-4 text-right">
                    {m.proc_col_notices()}
                  </th>
                  <th scope="col" className="py-2 text-right">
                    {m.proc_col_value()}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.procurement.map((p) => (
                  <tr key={p.year} className="border-b border-rule">
                    <th scope="row" className="py-2 pr-4">
                      <Link to="/achizitii" search={{ an: p.year, cumparator: e.cui }}>
                        {p.year}
                      </Link>
                    </th>
                    <td className="py-2 pr-4 text-right">{nf.format(p.notices)}</td>
                    <td className="py-2 text-right">{p.value.RON ? money(p.value.RON) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h2 className="text-xl font-bold">{m.inst_profile_winners()}</h2>
            <ol className="mt-4">
              {data.winners.map((w) => (
                <li
                  key={w.cui ?? w.name}
                  className="flex justify-between gap-4 border-b border-rule py-2"
                >
                  <span>
                    {w.cui ? (
                      <Link to="/firme/$cui" params={{ cui: w.cui }}>
                        {who(w)}
                      </Link>
                    ) : (
                      who(w)
                    )}
                  </span>
                  <span className="tabular-nums">{nf.format(w.count)}</span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      ) : null}

      {data.childrenTotal ? (
        <section aria-labelledby="subordonate" className="mt-12">
          <h2 id="subordonate" className="text-xl font-bold">
            {m.inst_profile_children({ count: nf.format(data.childrenTotal) })}
          </h2>
          <ul className="mt-4 columns-1 gap-8 md:columns-2">
            {data.children.map((c) => (
              <li key={c.cui} className="break-inside-avoid py-1">
                <Link to="/institutii/$cui" params={{ cui: c.cui }}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
          {data.childrenTotal > data.children.length ? (
            <p className="mt-3">
              <Link to="/institutii" search={{ ordonator: e.cui }}>
                {m.inst_profile_children_all()}
              </Link>
            </p>
          ) : null}
        </section>
      ) : null}
    </Shell>
  )
}

function Shell({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <p className="text-sm">
        <Link to="/institutii">{m.inst_title()}</Link>
      </p>
      <h1 className="mt-2 text-3xl font-extrabold [font-stretch:80%]">{title}</h1>
      {children}
    </div>
  )
}
