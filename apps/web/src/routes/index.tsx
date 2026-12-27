import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { MiniBars, MiniLine, MiniMap } from '../components/minis'
import { SiteSearch } from '../components/site-search'
import { Stamp } from '../components/stamp'
import { assistantStatusQuery } from '../lib/assistant/status'
import { longDate } from '../lib/dates'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { highlightsQuery } from '../lib/highlights'
import { homeMinisQuery } from '../lib/home'
import { PREVIEW } from '../lib/preview'
import { isOverview, NAV } from '../lib/site-navigation'
import { SPENDING } from '../lib/spending-lines'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(highlightsQuery),
      context.queryClient.ensureQueryData(homeMinisQuery),
    ]),
  component: HomePage,
})

const rules = [m.rule_1, m.rule_2, m.rule_3, m.rule_4, m.rule_5] as const

function HomePage() {
  const { data: assistant } = useQuery(assistantStatusQuery)
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const { data: mini } = useSuspenseQuery(homeMinisQuery)
  const locale = getLocale()
  const show = (v: { verified: boolean } | null) => !!v && (v.verified || PREVIEW)
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const bn = (lei: string) => formatDecimal(shiftDecimal(lei.replace('-', ''), 9), 1, locale)
  const monthEnd = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      month: 'long',
      year: 'numeric',
    })
  const figures = [
    show(hl.localities) && hl.localities.total
      ? {
          key: 'primarii',
          big: nf.format(hl.localities.count),
          text: m.hl_local_own({
            total: nf.format(hl.localities.total),
            year: String(hl.localities.year),
          }),
          to: '/localitati' as const,
          search: { indicator: 'pondere_proprii', ordine: 'asc' },
        }
      : null,
    show(hl.deficit) && hl.deficit
      ? {
          key: 'deficit',
          big: m.hl_bn({
            value: formatDecimal(shiftDecimal(hl.deficit.amount.replace('-', ''), 3), 1, locale),
          }),
          text: m.hl_deficit({
            month: monthEnd(hl.deficit.end),
            pib: hl.deficit.pib ? formatDecimal(hl.deficit.pib.replace('-', ''), 2, locale) : '–',
          }),
          to: '/executie' as const,
        }
      : null,
    show(hl.procurement) && hl.procurement
      ? {
          key: 'achizitii',
          big: nf.format(hl.procurement.notices),
          text: hl.procurement.valueRon
            ? m.hl_procurement({
                year: hl.procurement.year,
                date: longDate(hl.procurement.until),
                value: bn(hl.procurement.valueRon),
              })
            : m.hl_procurement_novalue({
                year: hl.procurement.year,
                date: longDate(hl.procurement.until),
              }),
          to: '/achizitii' as const,
        }
      : null,
    show(hl.laws) && hl.laws
      ? {
          key: 'legi',
          big: nf.format(hl.laws.laws),
          text: m.hl_laws({
            year: hl.laws.year,
            date: longDate(hl.laws.until),
            ordinances: nf.format(hl.laws.ordinances),
          }),
          to: '/legislativ' as const,
        }
      : null,
  ].filter((f) => f !== null)

  const spending = mini.spending && (mini.spending.verified || PREVIEW) ? mini.spending : null
  // Milioane de lei → miliarde: mută doar virgula.
  const bnFromMil = (v: string) => formatDecimal(shiftDecimal(v, 3), 1, locale)
  const maxShare = Math.max(1, ...(spending?.top.map((d) => Number(d.share)) ?? []))
  const spendingLabel = Object.fromEntries(SPENDING)

  const sections = NAV.filter((s) => s.id !== 'ban' && s.id !== 'surse')
  const quick = [
    { to: '/localitati', label: m.home_quick_local() },
    { to: '/datorie', label: m.home_quick_debt() },
    ...(assistant?.enabled ? [{ to: '/asistent', label: m.home_quick_ban() }] : []),
  ]
  const debtLast = mini.debt.last
  const roads = mini.roads && (mini.roads.verified || PREVIEW) ? mini.roads : null
  const atlases = [
    {
      to: '/localitati',
      title: m.home_atlas_local(),
      text: m.home_atlas_local_text(),
      visual: <MiniMap paths={mini.map} w={mini.size.w} h={mini.size.h} />,
    },
    {
      to: '/datorie',
      title: m.home_atlas_debt(),
      text:
        debtLast?.v && show(mini.debt)
          ? m.home_atlas_debt_text({
              value: formatDecimal(debtLast.v, 1, locale),
              year: String(debtLast.x),
            })
          : m.home_atlas_debt_text_novalue(),
      visual: show(mini.debt) ? <MiniLine points={mini.debt.series} /> : null,
    },
    {
      to: '/drumuri',
      title: m.home_atlas_roads(),
      text: roads
        ? m.home_atlas_roads_text({
            value: formatDecimal(shiftDecimal(roads.total, 9), 1, locale),
            from: String(roads.from),
            to: String(roads.to),
          })
        : m.home_atlas_roads_text_novalue(),
      visual: roads ? <MiniBars points={roads.series} /> : null,
    },
  ]
  const questions = [
    { to: '/localitati', label: m.home_q_local() },
    { to: '/datorie', label: m.home_q_debt() },
    { to: '/buget', label: m.home_q_budget() },
    { to: '/drumuri', label: m.home_q_roads() },
    { to: '/mobilitate', label: m.home_q_fuel() },
    { to: '/achizitii', label: m.home_q_proc() },
    { to: '/legislativ', label: m.home_q_laws() },
    { to: '/saracie', label: m.home_q_poverty() },
  ]
  return (
    <>
      <section className="ledger border-b border-ink/15">
        <div className="relative mx-auto grid max-w-6xl gap-10 px-5 pb-16 pt-14 sm:px-8 sm:pl-16 md:grid-cols-[1fr_auto] md:pt-20">
          <div>
            <h1 className="max-w-[11ch] text-[clamp(3rem,9vw,7.25rem)] font-extrabold leading-[0.92] [font-stretch:78%]">
              {m.hero_title()}
            </h1>
            <p className="mt-8 max-w-[52ch] text-lg leading-relaxed text-ink-soft">
              {m.hero_lede()}
            </p>
            <div className="mt-8 max-w-xl">
              <SiteSearch />
            </div>
            <ul className="mt-5 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
              {quick.map((q) => (
                <li key={q.to}>
                  <Link to={q.to as never} className="font-bold">
                    {q.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          {spending ? (
            <section aria-labelledby="cheltuieli" className="w-full self-end md:w-[26rem]">
              <h2 id="cheltuieli" className="font-bold">
                {m.home_spending_title({ year: spending.end.slice(0, 4) })}
              </h2>
              <p className="font-display text-6xl font-extrabold tabular-nums [font-stretch:78%]">
                {m.hl_bn({ value: bnFromMil(spending.total) })}
              </p>
              <p className="mt-1 text-sm text-ink-soft">
                {m.home_spending_period({ month: monthEnd(spending.end) })}
                {spending.change !== null
                  ? ` ${m.home_spending_change({
                      pct: `${spending.change > 0 ? '+' : ''}${formatDecimal(spending.change.toFixed(1), 1, locale)} %`,
                    })}`
                  : ''}
              </p>
              <ul className="mt-4 grid list-none gap-3 p-0">
                {spending.top.map((d) => (
                  <li key={d.key}>
                    <p className="flex justify-between gap-4 text-sm">
                      <span>{spendingLabel[d.key]?.()}</span>
                      <span className="whitespace-nowrap font-bold tabular-nums">
                        {m.hl_bn({ value: bnFromMil(d.amount) })} ·{' '}
                        {formatPercent(d.share, locale, 1)}
                      </span>
                    </p>
                    <span className="mt-1 block h-2 bg-ink/10" aria-hidden="true">
                      <span
                        className="block h-full rounded-r bg-stamp"
                        style={{ width: `${(Number(d.share) / maxShare) * 100}%` }}
                      />
                    </span>
                  </li>
                ))}
              </ul>
              <Link to="/executie" className="mt-4 inline-block font-bold">
                {m.home_spending_more()}
              </Link>
            </section>
          ) : (
            <Stamp className="pointer-events-none mx-auto w-48 md:mt-4 md:w-72" />
          )}
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {figures.length ? (
          <section aria-labelledby="cifre" className="mt-14">
            <h2 id="cifre" className="text-2xl font-extrabold">
              {m.hl_title()}
            </h2>
            <p className="mt-2 max-w-prose text-sm text-ink-soft">{m.years_note()}</p>
            <ul className="mt-6 grid gap-8 md:grid-cols-2 lg:grid-cols-4">
              {figures.map((f) => (
                <li key={f.key} className="border-t-2 border-ink pt-3">
                  <p className="font-display text-5xl font-extrabold tabular-nums [font-stretch:78%]">
                    {f.big}
                  </p>
                  <p className="mt-2 text-ink-soft">{f.text}</p>
                  <Link
                    to={f.to}
                    search={('search' in f ? f.search : {}) as never}
                    className="mt-2 inline-block text-sm"
                  >
                    {m.hl_more()}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="atlase" className="mt-20">
          <h2 id="atlase" className="text-3xl font-extrabold">
            {m.home_atlas_title()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.home_atlas_lede()}</p>
          <ul className="mt-8 grid list-none gap-px bg-ink/15 p-0 sm:grid-cols-2">
            {atlases.map((a) => (
              <li key={a.to} className="bg-paper">
                <Link
                  to={a.to as never}
                  className="group grid h-full grid-cols-[7rem_minmax(0,1fr)] items-center gap-4 p-5 no-underline hover:bg-paper-deep sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:p-6"
                >
                  <div className="max-w-[16rem]">{a.visual}</div>
                  <div>
                    <h3 className="text-xl font-extrabold [font-stretch:85%] group-hover:underline sm:text-2xl">
                      {a.title}
                    </h3>
                    <p className="mt-2 text-ink-soft">{a.text}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="intrebari" className="mt-20">
          <h2 id="intrebari" className="text-3xl font-extrabold">
            {m.home_questions_title()}
          </h2>
          <ul className="mt-6 grid list-none gap-x-10 p-0 md:grid-cols-2">
            {questions.map((q) => (
              <li key={q.to} className="border-b border-rule">
                <Link
                  to={q.to as never}
                  className="flex min-h-14 items-center justify-between gap-4 py-3 text-lg font-bold no-underline hover:underline"
                >
                  {q.label}
                  <span aria-hidden="true" className="text-stamp">
                    ›
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <nav aria-labelledby="index" className="mt-20 border-t-2 border-ink pt-6">
          <h2 id="index" className="text-lg font-bold">
            {m.home_index_title()}
          </h2>
          <div className="mt-4 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {sections.map((s) => (
              <div key={s.id}>
                <h3 className="font-bold">
                  <Link to={s.href as never}>{s.label()}</Link>
                </h3>
                <ul className="mt-2 grid list-none gap-1 p-0 text-sm">
                  {s.pages
                    .filter((p) => !isOverview(p) && p.href !== s.href)
                    .map((p) => (
                      <li key={p.href}>
                        <Link to={p.href as never} className="text-ink-soft">
                          {p.label()}
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <section
          aria-labelledby="stare"
          className="mt-16 max-w-prose border-l-4 border-caution pl-5"
        >
          <h2 id="stare" className="text-lg font-bold">
            {m.status_title()}
          </h2>
          <p className="mt-2 text-ink-soft">
            {m.status_body()} <Link to="/surse">{m.hero_cta()}</Link>
          </p>
        </section>

        <section aria-labelledby="reguli" className="mt-24 max-w-3xl">
          <h2 id="reguli" className="text-2xl font-extrabold">
            {m.rules_title()}
          </h2>
          <ul className="ledger mt-6 pl-14 text-lg leading-8">
            {rules.map((rule) => (
              <li key={rule()}>{rule()}</li>
            ))}
          </ul>
        </section>
      </div>
    </>
  )
}
