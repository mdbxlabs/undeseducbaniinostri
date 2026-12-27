import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Collapsible } from '../components/ui/collapsible'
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
  type NoticeOut,
  PAGE,
  type Party,
  type ProcurementInput,
  partyKey,
  procurementInput,
  procurementQuery,
  type Sums,
  VIEWS,
} from '../lib/procurement'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const searchSchema = procurementInput.extend({
  vedere: procurementInput.shape.vedere.catch(undefined),
  pagina: procurementInput.shape.pagina.catch(undefined),
})

export const Route = createFileRoute('/achizitii')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(procurementQuery(deps)),
  head: () => ({ meta: [{ title: `${m.proc_title()} | ${m.site_name()}` }] }),
  component: ProcurementPage,
})

const viewLabel = {
  cumparatori: m.proc_view_buyers,
  castigatori: m.proc_view_winners,
  anunturi: m.proc_view_notices,
} as const

function ProcurementPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data, isFetching } = useQuery(procurementQuery(search))
  const locale = getLocale()
  const [text, setText] = useState(search.q ?? '')
  useEffect(() => {
    const t = setTimeout(() => {
      if ((search.q ?? '') !== text)
        navigate({
          search: (s) => ({ ...s, q: text || undefined, pagina: undefined }),
          replace: true,
        })
    }, 250)
    return () => clearTimeout(t)
  }, [text, search.q, navigate])

  if (!data) return null
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  if (!data.verified && !PREVIEW) {
    return (
      <Shell>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.proc_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  // Sumele rămân text zecimal; miliardele și milioanele doar mută virgula.
  const amount = (value: string, currency: string) => {
    const cur = currency === 'RON' ? 'lei' : currency
    const digits = (value.split('.')[0] ?? '').length
    if (digits > 9)
      return m.proc_bn({ value: formatDecimal(shiftDecimal(value, 9), 1, locale), cur })
    if (digits > 6)
      return m.proc_mil({ value: formatDecimal(shiftDecimal(value, 6), 1, locale), cur })
    return m.proc_amount({ value: formatDecimal(value, 0, locale), cur })
  }
  const sums = (s: Sums | null) =>
    s && Object.keys(s).length
      ? Object.entries(s)
          .map(([cur, v]) => amount(v, cur))
          .join(' + ')
      : null
  const others = (s: Sums) =>
    sums(Object.fromEntries(Object.entries(s).filter(([c]) => c !== 'RON')))
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  const who = (p: Party) => p.name ?? m.proc_cui_only({ cui: p.cui ?? '' })
  const pages = Math.ceil(data.total / PAGE)
  const set = (patch: Partial<ProcurementInput>) =>
    navigate({ search: (s) => ({ ...s, ...patch, pagina: undefined }) })
  const s = data.summary
  const totalText = s.value.RON ? amount(s.value.RON, 'RON') : null
  const otherText = others(s.value)

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <div className="mt-10 max-w-prose space-y-2">
        <p className="font-display text-2xl font-bold leading-snug [font-stretch:85%]">
          {m.proc_summary_novalue({ year: data.year, count: nf.format(s.notices) })}{' '}
          {totalText
            ? m.proc_summary_contracts({
                count: nf.format(s.contractNotices),
                value: totalText,
              })
            : null}
        </p>
        {otherText ? (
          <p className="text-ink-soft">{m.proc_other_currencies({ value: otherText })}</p>
        ) : null}
        {data.year === data.fetchedAt.slice(0, 4) ? (
          <p className="text-ink-soft">
            {m.proc_until({ date: fmtDate(data.fetchedAt.slice(0, 10)) })}
          </p>
        ) : null}
        {s.missingValue ? (
          <p className="text-ink-soft">
            {m.proc_summary_missing({ count: nf.format(s.missingValue) })}
          </p>
        ) : null}
        {s.frameworkNotices && sums(s.frameworkValue) ? (
          <p className="text-ink-soft">
            {m.proc_summary_framework({
              count: nf.format(s.frameworkNotices),
              value: sums(s.frameworkValue) as string,
            })}
          </p>
        ) : null}
        {s.largest.length ? (
          <Collapsible title={m.proc_largest_title()} className="pt-2">
            <p className="mt-2 text-sm text-ink-soft">{m.proc_largest_note()}</p>
            <ol className="mt-2 space-y-1">
              {s.largest.map((n: NoticeOut) => (
                <li key={n.pub} className="flex flex-wrap justify-between gap-x-4">
                  <span>
                    {n.buyers.map(who).join('; ')}{' '}
                    <a
                      href={`https://ted.europa.eu/${locale === 'ro' ? 'ro' : 'en'}/notice/-/detail/${n.pub}`}
                      rel="noopener"
                      className="text-sm"
                    >
                      {n.pub}
                    </a>
                  </span>
                  <span className="tabular-nums">
                    {n.value && n.currency ? amount(n.value, n.currency) : ''}
                  </span>
                </li>
              ))}
            </ol>
          </Collapsible>
        ) : null}
        {data.months < 12 ? (
          <p className="text-ink-soft">{m.proc_partial_year({ months: String(data.months) })}</p>
        ) : null}
        {data.missingMonths.length ? (
          <p className="border-l-4 border-caution pl-3">
            {m.proc_missing_months({ months: data.missingMonths.join(', ') })}
          </p>
        ) : null}
      </div>

      <search className="mt-10 grid gap-4 sm:grid-cols-[auto_1fr]">
        <SelectField
          label={m.proc_year()}
          value={String(data.year)}
          onValueChange={(v) => set({ an: v })}
          options={data.years.map((y) => ({ value: String(y), label: String(y) }))}
        />
        <TextField
          type="search"
          label={m.proc_search_label()}
          value={text}
          onValueChange={setText}
          placeholder={m.proc_search_placeholder()}
        />
      </search>

      <nav aria-label={m.proc_view_label()} className="mt-6 flex flex-wrap gap-x-6 gap-y-2">
        {VIEWS.map((v) => (
          <Link
            key={v}
            to="/achizitii"
            search={(x) => ({
              ...x,
              vedere: v,
              cumparator: undefined,
              castigator: undefined,
              pagina: undefined,
            })}
            aria-current={data.view === v ? 'page' : undefined}
            className={data.view === v ? 'font-bold no-underline' : ''}
          >
            {viewLabel[v]()}
          </Link>
        ))}
      </nav>

      {data.filter && (data.filter.buyer || data.filter.winner) ? (
        <div className="mt-6 border-l-4 border-stamp pl-4">
          <p className="font-bold">
            {data.filter.buyer
              ? m.proc_filter_buyer({ name: who(data.filter.buyer) })
              : m.proc_filter_winner({
                  name: data.filter.winner ? who(data.filter.winner) : '',
                })}
          </p>
          {sums(data.filter.value) ? (
            <p className="text-ink-soft">
              {m.proc_filter_value({ value: sums(data.filter.value) as string })}
            </p>
          ) : null}
          <Link
            to="/achizitii"
            search={(x) => ({ ...x, cumparator: undefined, castigator: undefined })}
          >
            {m.proc_filter_clear()}
          </Link>
        </div>
      ) : null}

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {m.proc_results({ count: nf.format(data.total) })}
      </p>
      {data.view === 'castigatori' ? (
        <p className="mt-2 max-w-prose text-sm text-ink-soft">{m.proc_winners_note()}</p>
      ) : data.view === 'cumparatori' ? (
        <p className="mt-2 max-w-prose text-sm text-ink-soft">{m.proc_buyers_note()}</p>
      ) : null}

      {data.total === 0 ? (
        <p className="mt-6 max-w-prose">{m.proc_none()}</p>
      ) : data.view === 'anunturi' ? (
        <ol className={`mt-3 border-t-2 border-ink ${isFetching ? 'opacity-60' : ''}`}>
          {data.notices.map((n) => (
            <li
              key={n.pub}
              className="grid gap-1 border-b border-rule py-3 sm:grid-cols-[9rem_1fr_auto] sm:gap-6"
            >
              <span className="text-sm text-ink-soft tabular-nums">{fmtDate(n.date)}</span>
              <div>
                <p className="font-bold">{n.buyers.map(who).join('; ')}</p>
                {n.winners.length ? (
                  <p className="text-sm">
                    {n.winners.map((w, i) => (
                      <span key={partyKey(w)}>
                        {i > 0 ? '; ' : ''}
                        {w.cui ? (
                          <Link to="/firme/$cui" params={{ cui: w.cui }}>
                            {who(w)}
                          </Link>
                        ) : (
                          <Link to="/achizitii" search={{ an: data.year, castigator: partyKey(w) }}>
                            {who(w)}
                          </Link>
                        )}
                      </span>
                    ))}
                  </p>
                ) : null}
                <p className="text-sm text-ink-soft">
                  <a
                    href={`https://ted.europa.eu/${locale === 'ro' ? 'ro' : 'en'}/notice/-/detail/${n.pub}`}
                    rel="noopener"
                  >
                    {m.proc_open_ted()} {n.pub}
                  </a>
                </p>
              </div>
              <div className="text-right tabular-nums">
                {n.frameworkValue && n.frameworkCurrency ? (
                  <span className="text-sm text-ink-soft">
                    {m.proc_framework_short({
                      value: amount(n.frameworkValue, n.frameworkCurrency),
                    })}
                  </span>
                ) : n.value && n.currency ? (
                  amount(n.value, n.currency)
                ) : (
                  <span className="text-ink-soft">{m.proc_value_missing()}</span>
                )}
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <div className="relative overflow-x-auto">
          <Table
            className={`mt-3 w-full border-collapse text-left ${isFetching ? 'opacity-60' : ''}`}
          >
            <TableHeader>
              <TableRow className="border-b-2 border-ink text-sm">
                <TableHead>
                  {data.view === 'cumparatori' ? m.proc_col_buyer() : m.proc_col_winner()}
                </TableHead>
                <TableHead className="max-sm:hidden">{m.proc_col_cui()}</TableHead>
                <TableHead align="right">{m.proc_col_notices()}</TableHead>
                {data.view === 'cumparatori' ? (
                  <TableHead align="right">{m.proc_col_value()}</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.parties.map((p) => (
                <TableRow key={p.key} className="border-b border-rule align-baseline">
                  <TableHead scope="row" className="font-normal">
                    <Link
                      to="/achizitii"
                      search={{
                        an: data.year,
                        ...(data.view === 'cumparatori'
                          ? { cumparator: p.key }
                          : { castigator: p.key }),
                      }}
                      className="font-bold"
                    >
                      {who(p)}
                    </Link>
                  </TableHead>
                  <TableCell className="tabular-nums max-sm:hidden">
                    {p.cui && data.view === 'castigatori' ? (
                      <Link to="/firme/$cui" params={{ cui: p.cui }}>
                        {p.cui}
                      </Link>
                    ) : p.cui ? (
                      <Link to="/institutii/$cui" params={{ cui: p.cui }}>
                        {p.cui}
                      </Link>
                    ) : (
                      ''
                    )}
                  </TableCell>
                  <TableCell className="tabular-nums" align="right">
                    {nf.format(p.count)}
                    {p.frameworks ? (
                      <span className="block whitespace-nowrap text-sm text-ink-soft">
                        {m.proc_frameworks_count({ count: nf.format(p.frameworks) })}
                      </span>
                    ) : null}
                  </TableCell>
                  {data.view === 'cumparatori' ? (
                    <TableCell className="tabular-nums" align="right">
                      {sums(p.value) ?? (
                        <span className="text-ink-soft">{m.proc_value_missing()}</span>
                      )}
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {pages > 1 ? (
        <nav
          className="mt-6 flex flex-wrap items-baseline gap-6"
          aria-label={m.proc_page({ page: String(data.page), pages: String(pages) })}
        >
          {data.page > 1 ? (
            <Link to="/achizitii" search={(x) => ({ ...x, pagina: data.page - 1 })}>
              {m.proc_prev()}
            </Link>
          ) : null}
          <span className="text-sm text-ink-soft">
            {m.proc_page({ page: String(data.page), pages: String(pages) })}
          </span>
          {data.page < pages ? (
            <Link to="/achizitii" search={(x) => ({ ...x, pagina: data.page + 1 })}>
              {m.proc_next()}
            </Link>
          ) : null}
        </nav>
      ) : null}

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.proc_source_body({ date: fmtDate(data.fetchedAt.slice(0, 10)) })}
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.proc_limits_body()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.proc_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.proc_lede()}</p>
      {children}
    </div>
  )
}
