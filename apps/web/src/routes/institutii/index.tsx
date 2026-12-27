import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { BarList } from '../../components/bar-list'
import { TextField } from '../../components/ui/input'
import { SelectField } from '../../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table'
import { entitiesQuery, PAGE_SIZE, searchInput } from '../../lib/entities'
import { PREVIEW } from '../../lib/preview'
import { m } from '../../paraglide/messages.js'
import { getLocale } from '../../paraglide/runtime.js'

const searchSchema = searchInput.extend({
  pagina: searchInput.shape.pagina.catch(undefined),
  ordonator: searchInput.shape.ordonator.catch(undefined),
})

export const Route = createFileRoute('/institutii/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(entitiesQuery(deps)),
  head: () => ({ meta: [{ title: `${m.inst_title()} | ${m.site_name()}` }] }),
  component: InstitutionsPage,
})

function InstitutionsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data, isFetching } = useQuery(entitiesQuery(search))
  const locale = getLocale()
  const [text, setText] = useState(search.q ?? '')

  // Căutarea pornește după o scurtă pauză de tastare; URL-ul păstrează starea.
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
      <Shell lede={m.inst_lede({ count: nf.format(data.totalAll) })}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.inst_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  const from = data.total === 0 ? 0 : (data.page - 1) * PAGE_SIZE + 1
  const to = Math.min(data.page * PAGE_SIZE, data.total)
  const pages = Math.ceil(data.total / PAGE_SIZE)
  const fmtDate = (iso: string) =>
    new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString(
      locale === 'ro' ? 'ro-RO' : 'en-GB',
      { day: 'numeric', month: 'long', year: 'numeric' },
    )

  return (
    <Shell lede={m.inst_lede({ count: nf.format(data.totalAll) })}>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <search className="mt-10 grid gap-4 sm:grid-cols-[1fr_auto]">
        <TextField
          type="search"
          label={m.inst_search_label()}
          value={text}
          onValueChange={setText}
          placeholder={m.inst_search_placeholder()}
        />
        <SelectField
          label={m.inst_county_label()}
          value={search.judet ?? ''}
          onValueChange={(v) =>
            navigate({ search: (s) => ({ ...s, judet: v || undefined, pagina: undefined }) })
          }
          options={[
            { value: '', label: m.inst_county_all() },
            ...data.counties.map((c) => ({ value: c, label: c })),
          ]}
        />
      </search>

      {data.parent ? (
        <p className="mt-6 flex flex-wrap items-baseline gap-x-4 border-l-4 border-stamp pl-4">
          <span className="font-bold">{m.inst_parent_filter({ name: data.parent.name })}</span>
          <Link
            to="/institutii"
            search={(s) => ({ ...s, ordonator: undefined, pagina: undefined })}
          >
            {m.inst_parent_clear()}
          </Link>
        </p>
      ) : null}

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {data.total > PAGE_SIZE
          ? m.inst_results_page({
              from: nf.format(from),
              to: nf.format(to),
              count: nf.format(data.total),
            })
          : data.total === 1
            ? m.inst_results_one()
            : m.inst_results({ count: nf.format(data.total) })}
      </p>

      {data.total === 0 ? (
        <p className="mt-6 max-w-prose">{m.inst_none()}</p>
      ) : (
        <Table
          className={`mt-3 w-full border-collapse text-left ${isFetching ? 'opacity-60' : ''}`}
        >
          <TableHeader className="max-md:sr-only">
            <TableRow className="border-b-2 border-ink text-sm">
              <TableHead>{m.inst_col_name()}</TableHead>
              <TableHead>{m.inst_col_cui()}</TableHead>
              <TableHead>{m.inst_col_place()}</TableHead>
              <TableHead>{m.inst_col_parent()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.rows.map((e) => (
              <TableRow
                key={e.cui}
                className="border-b border-rule align-top max-md:block max-md:py-3"
              >
                <TableHead scope="row" className="font-bold max-md:block max-md:py-0">
                  <Link to="/institutii/$cui" params={{ cui: e.cui }}>
                    {e.name}
                  </Link>
                  {e.tedNotices ? (
                    <Link
                      to="/achizitii"
                      search={{ an: data.tedYear, cumparator: e.cui }}
                      className="block text-sm font-normal"
                    >
                      {m.inst_ted_notices({
                        count: nf.format(e.tedNotices),
                        year: data.tedYear,
                      })}
                    </Link>
                  ) : null}
                </TableHead>
                <TableCell className="tabular-nums max-md:inline max-md:py-0 max-md:pr-3 max-md:text-sm">
                  {e.cui}
                </TableCell>
                <TableCell className="max-md:inline max-md:py-0 max-md:text-sm">
                  {e.uat ? `${e.uat}, ` : ''}
                  {e.county}
                </TableCell>
                <TableCell className="text-sm max-md:block max-md:py-1">
                  {e.parentCui ? (
                    <Link
                      to="/institutii"
                      search={{ ordonator: e.parentCui }}
                      aria-label={m.inst_parent_link({ name: e.parentName ?? e.parentCui })}
                    >
                      {e.parentName ?? e.parentCui}
                    </Link>
                  ) : (
                    <Link
                      to="/institutii"
                      search={{ ordonator: e.cui }}
                      aria-label={m.inst_parent_link({ name: e.name })}
                      className="text-ink-soft"
                    >
                      —
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {pages > 1 ? (
        <nav
          className="mt-6 flex gap-6"
          aria-label={m.inst_results({ count: nf.format(data.total) })}
        >
          {data.page > 1 ? (
            <Link to="/institutii" search={(s) => ({ ...s, pagina: data.page - 1 })}>
              {m.inst_prev()}
            </Link>
          ) : null}
          {data.page < pages ? (
            <Link to="/institutii" search={(s) => ({ ...s, pagina: data.page + 1 })}>
              {m.inst_next()}
            </Link>
          ) : null}
        </nav>
      ) : null}

      {data.overview ? (
        <div className="mt-14 grid gap-10 md:grid-cols-2">
          <section aria-labelledby="top-ord">
            <h2 id="top-ord" className="text-xl font-bold">
              {m.inst_top_parents_title()}
            </h2>
            <BarList
              rows={data.overview.parents.map((p) => ({
                id: p.cui,
                label: (
                  <Link to="/institutii" search={{ ordonator: p.cui }}>
                    {p.name}
                  </Link>
                ),
                value: nf.format(p.count),
                size: p.count,
              }))}
            />
          </section>
          <section aria-labelledby="top-jud">
            <h2 id="top-jud" className="text-xl font-bold">
              {m.inst_top_counties_title()}
            </h2>
            <BarList
              rows={data.overview.counties.map((c) => ({
                id: c.name,
                label: (
                  <Link to="/institutii" search={{ judet: c.name }}>
                    {c.name}
                  </Link>
                ),
                value: nf.format(c.count),
                size: c.count,
              }))}
            />
          </section>
        </div>
      ) : null}

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.inst_source_body({
              updated: fmtDate(data.meta.updated),
              date: fmtDate(data.meta.fetchedAt),
            })}
          </p>
          <p className="mt-2 break-all text-sm text-ink-soft">
            {m.budget_source_hash({ hash: data.meta.sha256 })}
          </p>
          <p className="mt-2">
            <a href={data.meta.url}>{m.exec_source_file()}</a>
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.budget_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.inst_limits_body()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ lede, children }: { lede: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.inst_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{lede}</p>
      {children}
    </div>
  )
}
