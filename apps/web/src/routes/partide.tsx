import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { BarList } from '../components/bar-list'
import { SelectField } from '../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { formatPercent } from '../lib/decimal'
import { share } from '../lib/elections-share'
import { partiesInput, partiesQuery } from '../lib/parties'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const MIN_INITIATIVES = 20

export const Route = createFileRoute('/partide')({
  validateSearch: partiesInput,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(partiesQuery(deps)),
  head: () => ({ meta: [{ title: `${m.party_title()} | ${m.site_name()}` }] }),
  component: PartiesPage,
})

function PartiesPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data } = useQuery(partiesQuery(search))
  const locale = getLocale()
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
  const max = Math.max(1, ...data.parties.map((p) => p.initiatives))
  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}
      <search className="mt-10">
        <SelectField
          className="max-w-xs"
          label={m.proc_year()}
          value={data.year ?? ''}
          onValueChange={(v) => navigate({ search: { an: v || undefined } })}
          options={[
            {
              value: '',
              label: m.party_all_years({ from: data.years[0] ?? '', to: data.years.at(-1) ?? '' }),
            },
            ...[...data.years].reverse().map((y) => ({ value: String(y), label: String(y) })),
          ]}
        />
      </search>
      <p className="mt-6 max-w-prose text-sm text-ink-soft">{m.party_note()}</p>
      <Table className="mt-4">
        <TableHeader>
          <TableRow className="border-b-2 border-ink text-sm">
            <TableHead>{m.party_col_party()}</TableHead>
            <TableHead align="right">{m.party_col_initiatives()}</TableHead>
            <TableHead className="max-sm:hidden" align="right">
              {m.party_col_alone()}
            </TableHead>
            <TableHead align="right">{m.party_col_laws()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.parties.map((p) => (
            <TableRow key={p.name} className="border-b border-rule align-baseline">
              <TableHead scope="row" className="font-normal">
                <Link
                  to="/legislativ"
                  search={{ partid: p.name, an: search.an }}
                  className="font-bold"
                >
                  {p.name}
                </Link>
              </TableHead>
              <TableCell align="right">
                <span className="inline-flex items-center justify-end gap-3">
                  <span className="relative hidden h-2 w-28 sm:inline-block" aria-hidden="true">
                    <span
                      className="absolute inset-y-0 left-0 rounded-r bg-stamp"
                      style={{ width: `${(p.initiatives / max) * 100}%` }}
                    />
                  </span>
                  <span className="inline-block w-14 text-right">{nf.format(p.initiatives)}</span>
                </span>
              </TableCell>
              <TableCell className="max-sm:hidden" align="right">
                {nf.format(p.alone)}
              </TableCell>
              <TableCell align="right">
                {nf.format(p.laws)}{' '}
                <span className="text-sm text-ink-soft">
                  ({formatPercent(share(p.laws, p.initiatives) ?? '0', locale)})
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <section aria-labelledby="succes" className="mt-14">
        <h2 id="succes" className="text-xl font-bold">
          {m.party_success_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">
          {m.party_success_note({ min: String(MIN_INITIATIVES) })}
        </p>
        <BarList
          max={1}
          rows={data.parties
            .filter((p) => p.initiatives >= MIN_INITIATIVES)
            .sort((a, b) => b.laws / b.initiatives - a.laws / a.initiatives)
            .map((p) => ({
              id: p.name,
              label: p.name,
              value: formatPercent(share(p.laws, p.initiatives) ?? '0', locale),
              size: p.laws / p.initiatives,
              note: m.party_success_counts({
                laws: nf.format(p.laws),
                initiatives: nf.format(p.initiatives),
              }),
            }))}
        />
      </section>
      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.party_limits()}</p>
      </aside>
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.party_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.party_lede()}</p>
      {children}
    </div>
  )
}
