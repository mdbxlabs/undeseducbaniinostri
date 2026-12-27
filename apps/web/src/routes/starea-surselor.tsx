import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { collectFetches, dayForm, type Freshness, freshnessOf, GRACE_DAYS } from '../lib/freshness'
import { snapshot } from '../lib/snapshot'
import { domainLabel, getSources, statusLabel } from '../lib/sources'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const FETCHES = [
  'achizitii-ted',
  'alegeri',
  'bgc',
  'bugete-locale',
  'cofog',
  'datorie',
  'entitati',
  'fonduri',
  'indicatori',
  'recente',
  'senat-legi',
].map((name) => snapshot(`${name}.json`, (raw) => collectFetches([raw])))

const getFreshness = createServerFn({ method: 'GET' }).handler(async () => {
  const [sources, ...maps] = await Promise.all([getSources(), ...FETCHES.map((read) => read())])
  const now = new Date()
  const latest = new Map<string, string>()
  for (const map of maps) {
    for (const [id, at] of map) {
      const prev = latest.get(id)
      if (!prev || Date.parse(at) > Date.parse(prev)) latest.set(id, at)
    }
  }
  const rows = freshnessOf(sources, latest, now)
  return { now: now.toISOString(), rows }
})

const freshnessQuery = queryOptions({ queryKey: ['freshness'], queryFn: () => getFreshness() })

export const Route = createFileRoute('/starea-surselor')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(freshnessQuery),
      context.queryClient.ensureQueryData({ queryKey: ['sources'], queryFn: () => getSources() }),
    ]),
  head: () => ({ meta: [{ title: `${m.fresh_title()} | ${m.site_name()}` }] }),
  component: FreshnessPage,
})

const daysText = (n: number, locale: 'ro' | 'en') =>
  ({ one: m.fresh_days_one, few: m.fresh_days_few, many: m.fresh_days_many })[dayForm(n, locale)]({
    n: String(n),
  })

const freqLabel = {
  zilnic: m.freq_zilnic,
  săptămânal: m.freq_saptamanal,
  lunar: m.freq_lunar,
  trimestrial: m.freq_trimestrial,
  anual: m.freq_anual,
} as const

const stateLabel: Record<Freshness, () => string> = {
  fresh: m.fresh_state_fresh,
  late: m.fresh_state_late,
  unknown: m.fresh_state_unknown,
}

function FreshnessPage() {
  const { data } = useSuspenseQuery(freshnessQuery)
  const { data: sources } = useSuspenseQuery({
    queryKey: ['sources'],
    queryFn: () => getSources(),
  })
  const locale = getLocale()
  const fmt = new Intl.DateTimeFormat(locale === 'ro' ? 'ro-RO' : 'en-GB', {
    dateStyle: 'medium',
    timeZone: 'Europe/Bucharest',
  })
  const byId = new Map(data.rows.map((r) => [r.id, r]))
  const count = (s: Freshness) => data.rows.filter((r) => r.state === s).length
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.fresh_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.fresh_lede()}</p>
      <p className="mt-6 max-w-prose font-bold">
        {m.fresh_summary({
          fresh: String(count('fresh')),
          late: String(count('late')),
          unknown: String(count('unknown')),
        })}
      </p>
      <div className="mt-6 overflow-x-auto">
        <Table className="min-w-[48rem]">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.col_source()}</TableHead>
              <TableHead>{m.fresh_col_cadence()}</TableHead>
              <TableHead>{m.fresh_col_fetched()}</TableHead>
              <TableHead>{m.fresh_col_state()}</TableHead>
              <TableHead>{m.fresh_col_status()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sources.map((s) => {
              const r = byId.get(s.id)
              return (
                <TableRow key={s.id} className="border-b border-rule align-top">
                  <TableHead scope="row" className="py-3 font-normal">
                    <a href={s.url} rel="noopener" className="font-bold">
                      {s.name[locale]}
                    </a>
                    <span className="block text-sm text-ink-soft">
                      {s.institution} · {domainLabel(s.domain)}
                    </span>
                  </TableHead>
                  <TableCell className="py-3">
                    {freqLabel[s.frequency]()}
                    <span className="block text-sm text-ink-soft">
                      {m.fresh_threshold({ span: daysText(GRACE_DAYS[s.frequency], locale) })}
                    </span>
                  </TableCell>
                  <TableCell className="py-3 tabular-nums">
                    {r?.fetchedAt && r.ageDays !== null ? (
                      <>
                        {fmt.format(new Date(r.fetchedAt))}
                        <span className="block text-sm text-ink-soft">
                          {r.ageDays === 0
                            ? m.fresh_today()
                            : m.fresh_age({ span: daysText(r.ageDays, locale) })}
                        </span>
                      </>
                    ) : (
                      m.budget_missing()
                    )}
                  </TableCell>
                  <TableCell className="py-3 font-bold">
                    {stateLabel[r?.state ?? 'unknown']()}
                  </TableCell>
                  <TableCell className="py-3">
                    {statusLabel(s.status)}
                    <span className="block text-sm text-ink-soft">
                      {s.verifiedAt
                        ? (s.verifiedBy === 'automat' ? m.fresh_verified_auto : m.fresh_verified)({
                            date: fmt.format(new Date(s.verifiedAt)),
                          })
                        : m.fresh_unverified()}
                    </span>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <p className="mt-6 max-w-prose text-sm text-ink-soft">{m.fresh_note()}</p>
    </div>
  )
}
