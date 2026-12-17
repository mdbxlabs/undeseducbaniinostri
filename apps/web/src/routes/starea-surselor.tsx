import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { collectFetches, dayForm, type Freshness, freshnessOf, GRACE_DAYS } from '../lib/freshness'
import { domainLabel, getSources, statusLabel } from '../lib/sources'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const getFreshness = createServerFn({ method: 'GET' }).handler(async () => {
  const [sources, ...snaps] = await Promise.all([
    getSources(),
    import('../data/achizitii-ted.json'),
    import('../data/alegeri.json'),
    import('../data/bgc.json'),
    import('../data/bugete-locale.json'),
    import('../data/cofog.json'),
    import('../data/datorie.json'),
    import('../data/entitati.json'),
    import('../data/fonduri.json'),
    import('../data/indicatori.json'),
    import('../data/recente.json'),
    import('../data/senat-legi.json'),
  ])
  const now = new Date()
  const rows = freshnessOf(sources, collectFetches(snaps.map((s) => s.default)), now)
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
        <table className="w-full min-w-[48rem] border-collapse text-left">
          <thead>
            <tr className="border-b-2 border-ink">
              <th scope="col" className="py-2 pr-4">
                {m.col_source()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.fresh_col_cadence()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.fresh_col_fetched()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.fresh_col_state()}
              </th>
              <th scope="col" className="py-2">
                {m.fresh_col_status()}
              </th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => {
              const r = byId.get(s.id)
              return (
                <tr key={s.id} className="border-b border-rule align-top">
                  <th scope="row" className="py-3 pr-4 font-normal">
                    <a href={s.url} rel="noopener" className="font-bold">
                      {s.name[locale]}
                    </a>
                    <span className="block text-sm text-ink-soft">
                      {s.institution} · {domainLabel(s.domain)}
                    </span>
                  </th>
                  <td className="py-3 pr-4">
                    {freqLabel[s.frequency]()}
                    <span className="block text-sm text-ink-soft">
                      {m.fresh_threshold({ span: daysText(GRACE_DAYS[s.frequency], locale) })}
                    </span>
                  </td>
                  <td className="py-3 pr-4 tabular-nums">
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
                  </td>
                  <td className="py-3 pr-4 font-bold">{stateLabel[r?.state ?? 'unknown']()}</td>
                  <td className="py-3">
                    {statusLabel(s.status)}
                    <span className="block text-sm text-ink-soft">
                      {s.verifiedAt
                        ? (s.verifiedBy === 'automat' ? m.fresh_verified_auto : m.fresh_verified)({
                            date: fmt.format(new Date(s.verifiedAt)),
                          })
                        : m.fresh_unverified()}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-6 max-w-prose text-sm text-ink-soft">{m.fresh_note()}</p>
    </div>
  )
}
