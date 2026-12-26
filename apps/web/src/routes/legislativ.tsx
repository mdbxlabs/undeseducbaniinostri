import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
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
import { LEG_PAGE, legislativeInput, legislativeQuery, OUTCOMES } from '../lib/legislative'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const searchSchema = legislativeInput.extend({
  initiator: legislativeInput.shape.initiator.catch(undefined),
  rezultat: legislativeInput.shape.rezultat.catch(undefined),
  pagina: legislativeInput.shape.pagina.catch(undefined),
})

export const Route = createFileRoute('/legislativ')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(legislativeQuery(deps)),
  head: () => ({ meta: [{ title: `${m.leg_title()} | ${m.site_name()}` }] }),
  component: LegislativePage,
})

const outcomeLabel = {
  lege: m.leg_outcome_law,
  oprita: m.leg_outcome_stopped,
  in_curs: m.leg_outcome_ongoing,
} as const
const initiatorLabel = {
  guvern: m.leg_init_government,
  parlamentari: m.leg_init_parliament,
  cetateni: m.leg_init_citizens,
  altul: m.leg_init_other,
} as const
const chamberLabel: Record<string, () => string> = {
  SE: m.leg_chamber_senate,
  CD: m.leg_chamber_deputies,
}

/** „Popescu Ion - senator PNL; …” → primele nume și numărul pe partide, din fișă. */
function initiatorsSummary(raw: string) {
  const people = raw
    .split(';')
    .map((x) => x.trim())
    .filter(Boolean)
  const parties = new Map<string, number>()
  for (const p of people) {
    const party = /-\s*(?:senator|deputat)\s+(.+)$/i.exec(p)?.[1]?.trim()
    if (party) parties.set(party, (parties.get(party) ?? 0) + 1)
  }
  const names = people.map((p) => p.split(' - ')[0]?.trim() ?? p)
  return { names, parties: [...parties.entries()].sort((a, b) => b[1] - a[1]) }
}

function LegislativePage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data, isFetching } = useQuery(legislativeQuery(search))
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
          <p className="mt-2 text-ink-soft">{m.leg_unverified_body()}</p>
        </section>
      </Shell>
    )
  }
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  const s = data.summary
  const pages = Math.ceil(data.total / LEG_PAGE)
  const set = (patch: Record<string, string | undefined>) =>
    navigate({ search: (x) => ({ ...x, ...patch, pagina: undefined }) })

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <div className="mt-10 max-w-prose space-y-2">
        <p className="font-display text-2xl font-bold leading-snug [font-stretch:85%]">
          {m.leg_summary({
            year: data.year,
            total: nf.format(s.total),
            government: nf.format(s.government),
            parliament: nf.format(s.parliament),
          })}
        </p>
        <p className="text-ink-soft">
          {m.leg_summary_laws({
            laws: nf.format(s.laws),
            ordinances: nf.format(s.lawsApprovingOrdinances),
            stopped: nf.format(s.stopped),
            ongoing: nf.format(s.ongoing),
          })}
        </p>
        <p>
          {m.leg_summary_success({
            government: nf.format(s.government),
            govLaws: nf.format(s.lawsFromGovernment),
            parliament: nf.format(s.parliament),
            parLaws: nf.format(s.lawsFromParliament),
          })}
        </p>
        <p className="text-ink-soft">{m.leg_summary_urgent({ urgent: nf.format(s.urgent) })}</p>
        {s.medianDaysToLaw !== null ? (
          <p className="text-ink-soft">
            {m.leg_summary_days({ days: nf.format(s.medianDaysToLaw) })}
          </p>
        ) : null}
        {data.year === data.fetchedAt.slice(0, 4) ? (
          <p className="text-ink-soft">
            {m.proc_until({ date: fmtDate(data.fetchedAt.slice(0, 10)) })}
          </p>
        ) : null}
      </div>

      {data.byParty.length > 0 ? (
        <section aria-labelledby="partide" className="mt-10 max-w-2xl">
          <h2 id="partide" className="text-xl font-bold">
            {m.leg_party_title()}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">{m.leg_party_note()}</p>
          <Table className="mt-3">
            <TableHeader>
              <TableRow className="border-b-2 border-ink text-sm">
                <TableHead>{m.cdep_col_group()}</TableHead>
                <TableHead align="right">{m.leg_party_col_proposed()}</TableHead>
                <TableHead align="right">{m.leg_party_col_laws()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.byParty.map((p) => (
                <TableRow key={p.name} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {p.name}
                  </TableHead>
                  <TableCell align="right">
                    <Link
                      to="/legislativ"
                      hash="rezultate"
                      search={{
                        an: data.year,
                        partid: p.name,
                        initiator: 'parlamentari',
                        rezultat: undefined,
                      }}
                    >
                      {nf.format(p.proposed)}
                    </Link>
                  </TableCell>
                  <TableCell align="right">
                    <Link
                      to="/legislativ"
                      hash="rezultate"
                      search={{
                        an: data.year,
                        partid: p.name,
                        initiator: 'parlamentari',
                        rezultat: 'lege',
                      }}
                    >
                      {nf.format(p.laws)}
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <search className="mt-10 grid gap-4 sm:grid-cols-[auto_auto_auto_1fr]">
        <Select
          label={m.proc_year()}
          value={data.year}
          onChange={(v) => set({ an: v })}
          options={data.years.map((y) => [y, y])}
        />
        <Select
          label={m.leg_filter_initiator()}
          value={search.initiator ?? ''}
          onChange={(v) => set({ initiator: v || undefined })}
          options={[
            ['', m.leg_all()],
            ...(Object.keys(initiatorLabel) as (keyof typeof initiatorLabel)[]).map(
              (k) => [k, initiatorLabel[k]()] as [string, string],
            ),
          ]}
        />
        <Select
          label={m.leg_filter_outcome()}
          value={search.rezultat ?? ''}
          onChange={(v) => set({ rezultat: v || undefined })}
          options={[
            ['', m.leg_all()],
            ...OUTCOMES.map((k) => [k, outcomeLabel[k]()] as [string, string]),
          ]}
        />
        <TextField
          type="search"
          label={m.leg_search_label()}
          value={text}
          onValueChange={setText}
          placeholder={m.leg_search_placeholder()}
        />
      </search>

      {search.partid ? (
        <p className="mt-6 flex flex-wrap items-baseline gap-x-4 border-l-4 border-stamp pl-4">
          <span className="font-bold">{m.leg_party_filter({ party: search.partid })}</span>
          <Link to="/legislativ" search={(x) => ({ ...x, partid: undefined, pagina: undefined })}>
            {m.leg_party_clear()}
          </Link>
        </p>
      ) : null}

      <p id="rezultate" className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {m.proc_results({ count: nf.format(data.total) })}
      </p>

      {data.total === 0 ? (
        <p className="mt-6 max-w-prose">{m.proc_none()}</p>
      ) : (
        <ol className={`mt-3 border-t-2 border-ink ${isFetching ? 'opacity-60' : ''}`}>
          {data.rows.map((b) => {
            const [num, yr] = b.id.slice(1).split('/')
            const ini = initiatorsSummary(b.initiators)
            return (
              <li
                key={b.id}
                className="grid gap-2 border-b border-rule py-4 md:grid-cols-[8rem_1fr]"
              >
                <div className="text-sm">
                  <a
                    href={`https://www.senat.ro/legis/lista.aspx?nr_cls=L${num}&an_cls=${yr}`}
                    rel="noopener"
                    className="font-bold"
                  >
                    {b.id}
                  </a>
                  {b.registered ? (
                    <span className="block text-ink-soft">{fmtDate(b.registered)}</span>
                  ) : null}
                </div>
                <div>
                  <p className="font-bold leading-snug">{b.title}</p>
                  <p className="mt-1 text-sm text-ink-soft">
                    {b.initiator === 'parlamentari' && ini.names.length > 2
                      ? m.leg_initiators_many({
                          names: ini.names.slice(0, 2).join(', '),
                          more: nf.format(ini.names.length - 2),
                        })
                      : ini.names.join(', ')}
                    {ini.parties.length ? (
                      <span>
                        {' '}
                        ({ini.parties.map(([p, n]) => `${p} ${nf.format(n)}`).join(', ')})
                      </span>
                    ) : null}
                  </p>
                  <p className="mt-1 text-sm">
                    <span
                      className={
                        b.outcome === 'lege'
                          ? 'border-l-4 border-stamp pl-2 font-bold'
                          : 'border-l-4 border-rule pl-2'
                      }
                    >
                      {b.stage}
                    </span>
                    {b.law ? (
                      <span className="ml-3 font-bold">
                        {m.leg_law_number({
                          number: String(b.law.number),
                          date: fmtDate(b.law.date),
                        })}
                      </span>
                    ) : null}
                    {b.urgent ? <span className="ml-3 text-ink-soft">{m.leg_urgent()}</span> : null}
                  </p>
                  {b.votes.length ? (
                    <ul className="mt-1 text-sm text-ink-soft">
                      {b.votes.map((v) => (
                        <li key={`${v.date}-${v.chamber}`}>
                          {m.leg_vote({
                            chamber: chamberLabel[v.chamber]?.() ?? v.chamber,
                            date: fmtDate(v.date),
                            for: nf.format(v.for),
                            against: nf.format(v.against),
                            abstain: nf.format(v.abstain),
                          })}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ol>
      )}

      {pages > 1 ? (
        <nav className="mt-6 flex flex-wrap items-baseline gap-6" aria-label={m.leg_pages()}>
          {data.page > 1 ? (
            <Link to="/legislativ" search={(x) => ({ ...x, pagina: data.page - 1 })}>
              {m.proc_prev()}
            </Link>
          ) : null}
          <span className="text-sm text-ink-soft">
            {m.proc_page({ page: String(data.page), pages: String(pages) })}
          </span>
          {data.page < pages ? (
            <Link to="/legislativ" search={(x) => ({ ...x, pagina: data.page + 1 })}>
              {m.proc_next()}
            </Link>
          ) : null}
        </nav>
      ) : null}

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.leg_source_body({ date: fmtDate(data.fetchedAt.slice(0, 10)) })}
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.leg_limits_body()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: [string, string][]
}) {
  return (
    <SelectField
      label={label}
      value={value}
      onValueChange={onChange}
      options={options.map(([v, l]) => ({ value: v, label: l }))}
    />
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.leg_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.leg_lede()}</p>
      {children}
    </div>
  )
}
