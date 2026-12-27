import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { BarList } from '../components/bar-list'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { formatDecimal } from '../lib/decimal'
import { compareLatest, type JusticeKey, justiceQuery } from '../lib/justice'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/justitie')({
  loader: ({ context }) => context.queryClient.ensureQueryData(justiceQuery),
  head: () => ({ meta: [{ title: `${m.ju_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const num = (v: number, digits = 0) => formatDecimal(v.toFixed(digits), digits, getLocale())

const SECTIONS: { id: JusticeKey; title: () => string; value: (v: number) => string }[] = [
  { id: 'durata', title: m.ju_durata, value: (v) => m.ju_days({ n: num(v) }) },
  { id: 'durata_civil', title: m.ju_durata_civil, value: (v) => m.ju_days({ n: num(v) }) },
  {
    id: 'durata_contencios',
    title: m.ju_durata_contencios,
    value: (v) => m.ju_days({ n: num(v) }),
  },
  { id: 'solutionare', title: m.ju_solutionare, value: (v) => `${num(v * 100)} %` },
  { id: 'restante', title: m.ju_restante, value: (v) => num(v, 1) },
  { id: 'judecatori', title: m.ju_judecatori, value: (v) => num(v, 1) },
]

function countryName(geo: string) {
  const code = geo === 'EL' ? 'GR' : geo
  return new Intl.DisplayNames(getLocale(), { type: 'region' }).of(code) ?? geo
}

function Page() {
  const { data } = useSuspenseQuery(justiceQuery)
  if (!data.verified && !PREVIEW) return <Unverified heading={m.ju_title()} lede={m.ju_lede()} />
  const d = data.data
  return (
    <Shell heading={m.ju_title()} lede={m.ju_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={d.fetchedAt} />
      {SECTIONS.map((s) => {
        const c = compareLatest(d.indicators[s.id])
        if (!c) return null
        return (
          <section key={s.id} aria-labelledby={`ju-${s.id}`} className="mt-14">
            <h2 id={`ju-${s.id}`} className="text-xl font-bold">
              {s.title()}
            </h2>
            <p className="mt-2 font-display text-4xl font-extrabold text-stamp [font-stretch:80%]">
              {s.value(c.value)}
            </p>
            <p className="text-sm text-ink-soft">{m.ju_ro_year({ year: c.year })}</p>
            <p className="mt-2 max-w-prose text-sm text-ink-soft">
              {m.ju_history()}{' '}
              {c.history
                .slice(1, 5)
                .map(([year, v]) => `${year}: ${s.value(Number(v))}`)
                .join(' · ')}
            </p>
            <details className="mt-3">
              <summary className="cursor-pointer font-bold">
                {m.ju_compare({ n: String(c.rows.length) })}
              </summary>
              <BarList
                rows={c.rows.map((r) => ({
                  id: r.geo,
                  label:
                    r.geo === 'RO' ? <strong>{countryName(r.geo)}</strong> : countryName(r.geo),
                  value: s.value(r.value),
                  size: r.value,
                }))}
              />
            </details>
          </section>
        )
      })}
      <aside className="mt-16 border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.ju_source()}</p>
        <p className="mt-2">
          <a href={d.url} rel="noreferrer">
            {m.ju_source_link()}
          </a>
        </p>
      </aside>
    </Shell>
  )
}
