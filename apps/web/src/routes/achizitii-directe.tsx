import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { BarList } from '../components/bar-list'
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
import { formatDecimal } from '../lib/decimal'
import { directQuery } from '../lib/direct'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/achizitii-directe')({
  validateSearch: z.object({ q: z.string().max(80).optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ q: search.q ?? '' }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(directQuery(deps.q)),
  head: () => ({ meta: [{ title: `${m.da_title()} | ${m.site_name()}` }] }),
  component: Page,
})

type Row = { cui: string; nume: string; numar: number; valoare: string }

const lei = (v: string) => m.da_lei({ value: formatDecimal(v, 0, getLocale()) })
const count = (n: number) => formatDecimal(String(n), 0, getLocale())

function Ranking({ title, head, rows }: { title: string; head: string; rows: Row[] }) {
  if (rows.length === 0) return null
  return (
    <section className="mt-14">
      <h2 className="text-xl font-bold">{title}</h2>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[32rem]">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{head}</TableHead>
              <TableHead align="right">{m.da_col_count()}</TableHead>
              <TableHead align="right">{m.da_col_value()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.cui} className="border-b border-rule">
                <TableHead scope="row" className="font-normal">
                  {r.nume}
                </TableHead>
                <TableCell align="right">{count(r.numar)}</TableCell>
                <TableCell align="right">{lei(r.valoare)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}

function Page() {
  const { q = '' } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data } = useSuspenseQuery(directQuery(q))
  if (!data || (!data.verified && !PREVIEW)) {
    return <Unverified heading={m.da_title()} lede={m.da_lede()} />
  }
  return (
    <Shell heading={m.da_title()} lede={m.da_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />
      <p className="mt-10 font-display text-5xl font-extrabold text-stamp tabular-nums [font-stretch:80%]">
        {m.hl_bn({ value: formatDecimal(String(Number(data.total) / 1e9), 2, getLocale()) })}
      </p>
      <p className="mt-2 max-w-prose text-ink-soft">
        {m.da_total({
          count: count(data.count),
          year: data.year,
          quarters: data.files.map((f) => `T${f.trimestru}`).join(', '),
          authorities: count(data.authorityCount),
        })}
      </p>

      <form
        className="mt-8 flex max-w-xl gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          const value = String(new FormData(e.currentTarget).get('q') ?? '').trim()
          navigate({ search: { q: value || undefined } })
        }}
      >
        <label className="grow">
          <span className="block text-sm font-bold">{m.da_search()}</span>
          <input
            key={q}
            name="q"
            defaultValue={q}
            maxLength={80}
            className="mt-1 w-full border border-ink bg-transparent px-3 py-2"
          />
        </label>
        <button type="submit" className="self-end border border-ink px-4 py-2 font-bold">
          {m.da_search_go()}
        </button>
      </form>
      {q && data.authorities.length === 0 && data.winners.length === 0 ? (
        <p className="mt-6 text-ink-soft">{m.da_none()}</p>
      ) : null}

      <Ranking title={m.da_buyers()} head={m.da_col_buyer()} rows={data.authorities} />
      <Ranking title={m.da_suppliers()} head={m.da_col_supplier()} rows={data.winners} />

      <section className="mt-14">
        <h2 className="text-xl font-bold">{m.da_categories()}</h2>
        <div className="mt-4">
          <BarList
            rows={data.categories.map((c) => ({
              id: c.cpv,
              label: c.nume,
              value: lei(c.valoare),
              size: Number(c.valoare),
            }))}
          />
        </div>
      </section>

      <section className="mt-14">
        <h2 className="text-xl font-bold">{m.da_largest()}</h2>
        <ul className="mt-4 grid max-w-3xl list-none gap-3 p-0">
          {data.largest.map((p) => (
            <li key={p.numar} className="border-b border-rule pb-3">
              <p className="font-bold tabular-nums">{lei(p.valoare)}</p>
              <p>
                {p.numeAutoritate} → {p.numeCastigator ?? m.da_person()}
              </p>
              <p className="text-sm text-ink-soft">
                {p.cpv} · {longDate(p.data)} · {p.numar}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.da_source()}</p>
          <p className="mt-2">
            <a href={data.url} rel="noreferrer">
              data.gov.ro
            </a>
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.da_limits({
              threshold: lei(data.implausibleThreshold),
              implausible: count(data.implausibleCount),
            })}
          </p>
          <p className="mt-2">
            <Link to="/contracte">{m.nav_sicap()}</Link>
          </p>
        </div>
      </aside>
    </Shell>
  )
}
