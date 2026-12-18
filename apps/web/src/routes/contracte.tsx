import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { committed, type Masura, sicapQuery, type Total } from '../lib/sicap'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/contracte')({
  loader: ({ context }) => context.queryClient.ensureQueryData(sicapQuery),
  head: () => ({ meta: [{ title: `${m.sicap_title()} | ${m.site_name()}` }] }),
  component: ContractsPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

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
          <table className="w-full min-w-[46rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.sicap_col_quarter()}
                </th>
                {(['contract', 'subsecvent', 'acord-cadru'] as const).map((k) => (
                  <th key={k} scope="col" className="py-2 pr-4 text-right">
                    {measureLabel[k]()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.quarters.map((q) => (
                <tr key={q.quarter} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {quarter(q.quarter)}
                  </th>
                  {(['contract', 'subsecvent', 'acord-cadru'] as const).map((k) => (
                    <td key={k} className="py-2 pr-4 text-right">
                      <Cell total={q[k]} lei={lei} nf={nf} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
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
          <table className="w-full min-w-[52rem] border-collapse text-left tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.sicap_col_date()}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {m.sicap_col_authority()}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {m.sicap_col_type()}
                </th>
                <th scope="col" className="py-2 pr-4">
                  {m.sicap_col_notice()}
                </th>
                <th scope="col" className="py-2 text-right">
                  {m.sicap_col_value()}
                </th>
              </tr>
            </thead>
            <tbody>
              {data.largest.map((c) => (
                <tr
                  key={`${c.anunt}-${c.autoritate}-${c.valoare}-${c.data}`}
                  className="border-b border-rule"
                >
                  <td className="py-2 pr-4">{fmtDate(c.data)}</td>
                  <td className="py-2 pr-4">{c.numeAutoritate}</td>
                  <td className="py-2 pr-4">
                    {c.tip}, {measureLabel[c.masura]().toLowerCase()}
                  </td>
                  <td className="py-2 pr-4">{c.anunt}</td>
                  <td className="py-2 text-right">{lei(c.valoare)}</td>
                </tr>
              ))}
            </tbody>
          </table>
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
        <table className="w-full min-w-[46rem] border-collapse text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2 pr-4">
                {m.sicap_col_name()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.sicap_col_cui()}
              </th>
              <th scope="col" className="py-2 pr-4 text-right">
                {m.sicap_col_committed()}
              </th>
              <th scope="col" className={joint ? 'py-2 pr-4 text-right' : 'py-2 text-right'}>
                {m.sicap_col_framework()}
              </th>
              {joint ? (
                <th scope="col" className="py-2 text-right">
                  {m.sicap_col_joint()}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.cui} className="border-b border-rule">
                <th scope="row" className="py-2 pr-4 font-normal">
                  {r.nume}
                </th>
                <td className="py-2 pr-4">{r.cui}</td>
                <td className="py-2 pr-4 text-right">{lei(committed(r))}</td>
                <td className={joint ? 'py-2 pr-4 text-right' : 'py-2 text-right'}>
                  {lei(r['acord-cadru'].valoare)}
                </td>
                {joint ? <td className="py-2 text-right">{r.inAsociere ?? 0}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
