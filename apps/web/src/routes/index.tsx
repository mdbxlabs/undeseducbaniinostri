import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { MiniBars, MiniLine, MiniMap } from '../components/minis'
import { SiteSearch } from '../components/site-search'
import { Stamp } from '../components/stamp'
import { assistantStatusQuery } from '../lib/assistant/status'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { highlightsQuery } from '../lib/highlights'
import { homeMinisQuery } from '../lib/home'
import { TOPIC_PAGE } from '../lib/news'
import { PREVIEW } from '../lib/preview'
import { isOverview, NAV } from '../lib/site-navigation'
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
            ? m.hl_procurement({ year: hl.procurement.year, value: bn(hl.procurement.valueRon) })
            : m.hl_procurement_novalue({ year: hl.procurement.year }),
          to: '/achizitii' as const,
        }
      : null,
    show(hl.laws) && hl.laws
      ? {
          key: 'legi',
          big: nf.format(hl.laws.laws),
          text: m.hl_laws({ year: hl.laws.year, ordinances: nf.format(hl.laws.ordinances) }),
          to: '/legislativ' as const,
        }
      : null,
  ].filter((f) => f !== null)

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
    {
      to: '/stiri',
      title: m.home_atlas_news(),
      text: m.home_atlas_news_text(),
      visual: <NewsGlyph />,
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
          <Stamp className="pointer-events-none mx-auto w-48 md:mt-4 md:w-72" />
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        {figures.length ? (
          <section aria-labelledby="cifre" className="mt-14">
            <h2 id="cifre" className="text-2xl font-extrabold">
              {m.hl_title()}
            </h2>
            <ul className="mt-6 grid gap-8 md:grid-cols-3">
              {figures.map((f) => (
                <li key={f.key} className="border-t-2 border-ink pt-3">
                  <p className="font-display text-5xl font-extrabold tabular-nums [font-stretch:78%]">
                    {f.big}
                  </p>
                  <p className="mt-2 text-ink-soft">{f.text}</p>
                  <Link to={f.to} className="mt-2 inline-block text-sm">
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

        {mini.news && (mini.news.verified || PREVIEW) && mini.news.items.length ? (
          <section aria-labelledby="presa" className="mt-20">
            <h2 id="presa" className="text-3xl font-extrabold">
              {m.home_news_title()}
            </h2>
            <ol className="mt-6 max-w-4xl list-none p-0">
              {mini.news.items.map((n) => (
                <li key={n.id} className="border-b border-rule py-3">
                  <a href={n.url} target="_blank" rel="noreferrer noopener" className="font-bold">
                    {n.title}
                  </a>
                  <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-ink-soft">
                    <span>{n.outlet}</span>
                    {n.topics.slice(0, 2).map((t) => (
                      <Link key={t} to={TOPIC_PAGE[t] as never}>
                        {m[`topic_${t}`]()}
                      </Link>
                    ))}
                  </p>
                </li>
              ))}
            </ol>
            <p className="mt-4 max-w-prose text-sm text-ink-soft">{m.news_note()}</p>
            <p className="mt-4">
              <Link to="/stiri" className="font-bold">
                {m.home_news_all()}
              </Link>
            </p>
          </section>
        ) : null}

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

/** Coloane de ziar în linii de registru: fără date, doar semnul secțiunii. */
function NewsGlyph() {
  return (
    <svg viewBox="0 0 220 110" className="h-auto w-full" aria-hidden="true">
      {[0, 1, 2].map((c) =>
        [0, 1, 2, 3, 4, 5, 6].map((r) => (
          <rect
            key={`${c}-${r}`}
            x={8 + c * 70}
            y={10 + r * 13}
            width={r === 0 ? 60 : 60 - ((r * 7 + c * 5) % 18)}
            height={r === 0 ? 8 : 4}
            fill="var(--color-stamp)"
            fillOpacity={r === 0 ? 0.9 : 0.35}
          />
        )),
      )}
    </svg>
  )
}
