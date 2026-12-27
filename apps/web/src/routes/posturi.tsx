import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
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
import { formatDecimal } from '../lib/decimal'
import { postsQuery, yearChange } from '../lib/posts'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/posturi')({
  loader: ({ context }) => context.queryClient.ensureQueryData(postsQuery),
  head: () => ({ meta: [{ title: `${m.pb_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const num = (n: number) => formatDecimal(String(n), 0, getLocale())
const monthName = (ym: string) =>
  new Intl.DateTimeFormat(getLocale(), { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${ym}-01T00:00:00Z`),
  )

function Page() {
  const { data } = useSuspenseQuery(postsQuery)
  if (!data.verified && !PREVIEW) return <Unverified heading={m.pb_title()} lede={m.pb_lede()} />
  const d = data.data
  const change = yearChange(d.months)
  if (!change) return null
  const { last, diff } = change
  const top = d.institutions.slice(0, 15)
  return (
    <Shell heading={m.pb_title()} lede={m.pb_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={d.fetchedAt} />
      <section className="mt-10">
        <p className="font-display text-5xl font-extrabold text-stamp [font-stretch:80%]">
          {num(last.total)}
        </p>
        <p className="mt-1 text-ink-soft">{m.pb_total({ month: monthName(last.month) })}</p>
        {diff !== undefined ? (
          <p className="mt-2">
            {diff < 0 ? m.pb_fewer({ n: num(-diff) }) : m.pb_more({ n: num(diff) })}
          </p>
        ) : null}
        <BarList
          rows={[
            { id: 'central', label: m.pb_central(), value: num(last.central), size: last.central },
            { id: 'local', label: m.pb_local(), value: num(last.local), size: last.local },
          ]}
        />
      </section>
      <section aria-labelledby="pb-inst" className="mt-16">
        <h2 id="pb-inst" className="text-xl font-bold">
          {m.pb_institutions()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.pb_institutions_note()}</p>
        <BarList
          rows={top.map((i) => ({ id: i.name, label: i.name, value: num(i.posts), size: i.posts }))}
        />
        <details className="mt-6">
          <summary className="cursor-pointer font-bold">
            {m.pb_rest({ n: num(d.institutions.length - top.length) })}
          </summary>
          <ul className="mt-3 max-w-2xl">
            {d.institutions.slice(top.length).map((i) => (
              <li key={i.name} className="flex justify-between gap-3 border-b border-rule py-1">
                <span>{i.name}</span>
                <span className="tabular-nums">{num(i.posts)}</span>
              </li>
            ))}
          </ul>
        </details>
      </section>
      <section aria-labelledby="pb-luni" className="mt-16">
        <h2 id="pb-luni" className="text-xl font-bold">
          {m.pb_months()}
        </h2>
        <div className="relative mt-4 overflow-x-auto">
          <Table className="min-w-[22rem] text-sm">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.pb_month()}</TableHead>
                <TableHead align="right">{m.pb_all()}</TableHead>
                <TableHead align="right">{m.pb_central_short()}</TableHead>
                <TableHead align="right">{m.pb_local_short()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {d.months.toReversed().map((r) => (
                <TableRow key={r.month} className="border-b border-rule">
                  <TableHead scope="row">{monthName(r.month)}</TableHead>
                  <TableCell align="right">{num(r.total)}</TableCell>
                  <TableCell align="right">{num(r.central)}</TableCell>
                  <TableCell align="right">{num(r.local)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
      <aside className="mt-16 border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.pb_source()}</p>
        <p className="mt-2">
          <a href={d.url} rel="noreferrer">
            {m.pb_source_link()}
          </a>
        </p>
      </aside>
    </Shell>
  )
}
