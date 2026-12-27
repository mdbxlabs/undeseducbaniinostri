import { useSuspenseQuery } from '@tanstack/react-query'
import { ClientOnly, createFileRoute } from '@tanstack/react-router'
import { DeputiesByCounty } from '../components/deputies-by-county'
import { DeputiesExplorer } from '../components/deputies-explorer'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { cdepQuery } from '../lib/cdep'
import { toRows } from '../lib/db/deputies'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/camera')({
  loader: ({ context }) => context.queryClient.ensureQueryData(cdepQuery),
  head: () => ({ meta: [{ title: `${m.cdep_title()} | ${m.site_name()}` }] }),
  component: ChamberPage,
})

function ChamberPage() {
  const { data } = useSuspenseQuery(cdepQuery)
  const heading = m.cdep_title()
  const lede = m.cdep_lede()
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />

  const nf = new Intl.NumberFormat('ro-RO')
  const max = Math.max(...data.groups.map((g) => g.members))
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  const circ = (c: { number: number; name: string } | null) =>
    c ? `${c.number} / ${c.name}` : m.cdep_minorities()

  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />

      <p className="mt-10 max-w-prose font-display text-2xl font-bold leading-snug [font-stretch:85%]">
        {m.cdep_summary({
          seats: nf.format(data.seats),
          groups: data.groups.filter((g) => g.id !== '0').length,
          legislature: data.legislature,
        })}
      </p>

      <section aria-labelledby="g-t" className="mt-14">
        <h2 id="g-t" className="text-xl font-bold">
          {m.cdep_groups_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.cdep_groups_note()}</p>
        <div className="mt-4 relative overflow-x-auto">
          <Table className="min-w-[36rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.cdep_col_group()}</TableHead>
                <TableHead align="right">{m.cdep_col_members()}</TableHead>
                <TableHead className="w-1/3">
                  <span className="sr-only">{m.cdep_col_members()}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.groups.map((g) => (
                <TableRow key={g.id} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {g.name}
                  </TableHead>
                  <TableCell align="right">{nf.format(g.members)}</TableCell>
                  <TableCell aria-hidden="true">
                    <div
                      className="h-3 bg-stamp"
                      style={{ width: `${(g.members / max) * 100}%` }}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <DeputiesByCounty groups={data.groups} />

      <section aria-labelledby="x-t" className="mt-14">
        <h2 id="x-t" className="text-xl font-bold">
          {m.cdep_search_title()}
        </h2>
        {/* TanStack DB nu are SSR: căutarea live apare după hidratare, iar lista de mai jos,
            redată pe server, rămâne disponibilă fără JavaScript. */}
        <ClientOnly fallback={null}>
          <DeputiesExplorer
            rows={toRows(data.groups.flatMap((g) => g.deputies))}
            groups={data.groups.map((g) => ({ id: g.id, name: g.name }))}
          />
        </ClientOnly>
      </section>

      <section aria-labelledby="d-t" className="mt-14">
        <h2 id="d-t" className="text-xl font-bold">
          {m.cdep_deputies_title()}
        </h2>
        <div className="mt-4 space-y-3">
          {data.groups.map((g) => (
            <details key={g.id} className="border-b border-rule pb-2">
              <summary className="cursor-pointer py-1 font-bold">
                {g.name} ({nf.format(g.members)})
              </summary>
              <div className="mt-2 relative overflow-x-auto">
                <Table className="min-w-[30rem]">
                  <TableHeader>
                    <TableRow className="border-b border-ink">
                      <TableHead className="py-1">{m.cdep_col_name()}</TableHead>
                      <TableHead className="py-1">{m.cdep_col_circ()}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {g.deputies.map((d) => (
                      <TableRow key={d.id} className="border-b border-rule">
                        <TableHead scope="row" className="py-1 font-normal">
                          {d.name}
                          {d.groupNote ? ` (${d.groupNote})` : ''}
                          {d.since ? (
                            <span className="text-ink-soft">
                              {' '}
                              · {m.cdep_since({ date: fmtDate(d.since) })}
                            </span>
                          ) : null}
                        </TableHead>
                        <TableCell className="py-1">{circ(d.circumscription)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </details>
          ))}
        </div>
      </section>

      {data.ended.length > 0 ? (
        <section aria-labelledby="e-t" className="mt-14">
          <h2 id="e-t" className="text-xl font-bold">
            {m.cdep_ended_title()}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.cdep_ended_note()}</p>
          <div className="mt-4 relative overflow-x-auto">
            <Table className="min-w-[36rem]">
              <TableHeader>
                <TableRow className="border-b-2 border-ink">
                  <TableHead>{m.cdep_col_name()}</TableHead>
                  <TableHead>{m.cdep_col_group()}</TableHead>
                  <TableHead>{m.cdep_col_until()}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.ended.map((d) => (
                  <TableRow key={d.id} className="border-b border-rule">
                    <TableHead scope="row" className="font-normal">
                      {d.name}
                    </TableHead>
                    <TableCell>{data.groupName[d.groupId] ?? d.groupId}</TableCell>
                    <TableCell>{d.until ? fmtDate(d.until) : m.budget_missing()}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      ) : null}

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.cdep_source()}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.cdep_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}
