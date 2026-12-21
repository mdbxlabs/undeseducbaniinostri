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
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { PREVIEW } from '../lib/preview'
import { committed, type Masura, sicapQuery, type Total } from '../lib/sicap'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/contracte')({
  loader: ({ context }) => context.queryClient.ensureQueryData(sicapQuery),
  head: () => ({ meta: [{ title: `${m.sicap_title()} | ${m.site_name()}` }] }),
  component: ContractsPage,
})

const measureLabel: Record<Masura, () => string> = {
  contract: m.sicap_measure_contract,
  subsecvent: m.sicap_measure_subsecvent,
  'acord-cadru': m.sicap_measure_acord,
}

function ContractsPage() {
  const { data } = useSuspenseQuery(sicapQuery)
  const locale = getLocale()
  const heading = m.sicap_title()
  const lede = m.sicap_lede()
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />

  const nf = new Intl.NumberFormat('ro-RO')
  // Sumele rămân text zecimal; miliardele și milioanele doar mută virgula.
  const lei = (value: string) => {
    const digits = (value.split('.')[0] ?? '').length
    if (digits > 9)
      return m.proc_bn({ value: formatDecimal(shiftDecimal(value, 9), 1, locale), cur: 'lei' })
    if (digits > 6)
      return m.proc_mil({ value: formatDecimal(shiftDecimal(value, 6), 1, locale), cur: 'lei' })
    return m.proc_amount({ value: formatDecimal(value, 0, locale), cur: 'lei' })
  }
  const quarter = (q: string | null) => (q ? q.replace('-T', ', trim. ') : m.budget_missing())
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
  const t = data.totals

  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt} />

      <div className="mt-10 max-w-prose space-y-3">
        <p className="font-display text-2xl font-bold leading-snug [font-stretch:85%]">
          {m.sicap_summary({
            since: fmtDate(data.since),
            until: quarter(data.until),
            contracts: nf.format(t.contract.contracte),
            contractValue: lei(t.contract.valoare),
            calloffs: nf.format(t.subsecvent.contracte),
            calloffValue: lei(t.subsecvent.valoare),
          })}
        </p>
        <p className="text-ink-soft">
          {m.sicap_summary_framework({
            count: nf.format(t['acord-cadru'].contracte),
            value: lei(t['acord-cadru'].valoare),
          })}
        </p>
        <p className="text-sm text-ink-soft">
          {m.sicap_files({
            files: nf.format(data.files),
            contracts: nf.format(data.contracts),
            older: nf.format(data.olderContracts),
          })}
        </p>
      </div>

      <section aria-labelledby="s-q" className="mt-14">
        <h2 id="s-q" className="text-xl font-bold">
          {m.sicap_quarters_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.sicap_quarters_note()}</p>
        <div className="mt-4 overflow-x-auto">
          <Table className="min-w-[46rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.sicap_col_quarter()}</TableHead>
                {(['contract', 'subsecvent', 'acord-cadru'] as const).map((k) => (
                  <TableHead key={k} align="right">
                    {measureLabel[k]()}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.quarters.map((q) => (
                <TableRow key={q.quarter} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {quarter(q.quarter)}
                  </TableHead>
                  {(['contract', 'subsecvent', 'acord-cadru'] as const).map((k) => (
                    <TableCell key={k} align="right">
                      <Cell total={q[k]} lei={lei} nf={nf} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      <PartyTable
        id="s-a"
        title={m.sicap_authorities_title()}
        note={m.sicap_authorities_note({
          count: data.authorities.length,
          total: nf.format(data.authorityCount),
        })}
        rows={data.authorities}
        lei={lei}
      />
      <PartyTable
        id="s-w"
        title={m.sicap_winners_title()}
        note={m.sicap_winners_note({
          count: data.winners.length,
          total: nf.format(data.winnerCount),
        })}
        rows={data.winners}
        lei={lei}
        joint
      />

      <section aria-labelledby="s-l" className="mt-14">
        <h2 id="s-l" className="text-xl font-bold">
          {m.sicap_largest_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.sicap_largest_note()}</p>
        <div className="mt-4 overflow-x-auto">
          <Table className="min-w-[52rem]">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.sicap_col_date()}</TableHead>
                <TableHead>{m.sicap_col_authority()}</TableHead>
                <TableHead>{m.sicap_col_type()}</TableHead>
                <TableHead>{m.sicap_col_notice()}</TableHead>
                <TableHead align="right">{m.sicap_col_value()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.largest.map((c) => (
                <TableRow
                  key={`${c.anunt}-${c.autoritate}-${c.valoare}-${c.data}`}
                  className="border-b border-rule"
                >
                  <TableCell>{fmtDate(c.data)}</TableCell>
                  <TableCell>{c.numeAutoritate}</TableCell>
                  <TableCell>
                    {c.tip}, {measureLabel[c.masura]().toLowerCase()}
                  </TableCell>
                  <TableCell>{c.anunt}</TableCell>
                  <TableCell align="right">{lei(c.valoare)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>

      {data.implausible.length > 0 ? (
        <section aria-labelledby="s-i" className="mt-14 border-l-4 border-caution pl-5">
          <h2 id="s-i" className="text-xl font-bold">
            {m.sicap_implausible_title()}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">
            {m.sicap_implausible_note({ threshold: lei(data.implausibleThreshold) })}
          </p>
          <ul className="mt-3 list-none space-y-1 p-0 tabular-nums">
            {data.implausible.map((c) => (
              <li key={`${c.anunt}-${c.autoritate}`}>
                {fmtDate(c.data)} · {c.numeAutoritate} · {c.anunt} · {lei(c.valoare)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.sicap_source()}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.sicap_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Cell({
  total,
  lei,
  nf,
}: {
  total: Total
  lei: (v: string) => string
  nf: Intl.NumberFormat
}) {
  return (
    <>
      <span className="block">{lei(total.valoare)}</span>
      <span className="block text-sm text-ink-soft">{nf.format(total.contracte)}</span>
    </>
  )
}

type PartyRow = {
  cui: string
  nume: string
  contract: Total
  subsecvent: Total
  'acord-cadru': Total
  inAsociere?: number
}

function PartyTable({
  id,
  title,
  note,
  rows,
  lei,
  joint,
}: {
  id: string
  title: string
  note: string
  rows: PartyRow[]
  lei: (v: string) => string
  joint?: boolean
}) {
  return (
    <section aria-labelledby={id} className="mt-14">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{note}</p>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[46rem]">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.sicap_col_name()}</TableHead>
              <TableHead>{m.sicap_col_cui()}</TableHead>
              <TableHead align="right">{m.sicap_col_committed()}</TableHead>
              <TableHead className={joint ? 'py-2 pr-4 text-right' : 'py-2 text-right'}>
                {m.sicap_col_framework()}
              </TableHead>
              {joint ? <TableHead align="right">{m.sicap_col_joint()}</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.cui} className="border-b border-rule">
                <TableHead scope="row" className="font-normal">
                  {r.nume}
                </TableHead>
                <TableCell>{r.cui}</TableCell>
                <TableCell align="right">{lei(committed(r))}</TableCell>
                <TableCell className={joint ? 'py-2 pr-4 text-right' : 'py-2 text-right'}>
                  {lei(r['acord-cadru'].valoare)}
                </TableCell>
                {joint ? <TableCell align="right">{r.inAsociere ?? 0}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
