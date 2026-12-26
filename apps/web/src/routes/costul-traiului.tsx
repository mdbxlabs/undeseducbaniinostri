import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import { formatDecimal, formatPercent } from '../lib/decimal'
import { byAnnualChange, GROUPS, type Living, type LivingItem, livingQuery } from '../lib/living'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/costul-traiului')({
  loader: ({ context }) => context.queryClient.ensureQueryData(livingQuery),
  head: () => ({ meta: [{ title: `${m.ct_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const names: Record<string, () => string> = {
  paine: m.ct_paine,
  carne: m.ct_carne,
  lapte: m.ct_lapte,
  oua: m.ct_oua,
  ulei: m.ct_ulei,
  legume: m.ct_legume,
  fructe: m.ct_fructe,
  zahar: m.ct_zahar,
  chirie: m.ct_chirie,
  apa: m.ct_apa,
  curent: m.ct_curent,
  gaz: m.ct_gaz,
  lemne: m.ct_lemne,
  medicamente: m.ct_medicamente,
  carburanti: m.ct_carburanti,
}
const levels: Record<string, () => string> = {
  paine: m.ct_level_paine,
  lapte: m.ct_level_lapte,
  curent: m.ct_level_curent,
}
const groups = {
  mancare: m.ct_group_mancare,
  casa: m.ct_group_casa,
  sanatate: m.ct_group_sanatate,
  transport: m.ct_group_transport,
} as const

const name = (i: LivingItem) => names[i.id]?.() ?? i.id
const signed = (v: string | null) =>
  v === null ? '–' : `${Number(v) > 0 ? '+' : ''}${formatPercent(v, getLocale(), 1)}`
const whole = (v: string) => formatDecimal(v, 0, getLocale())
const month = (iso: string) =>
  new Date(`${iso}-15T12:00:00Z`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })

function Page() {
  const { data } = useSuspenseQuery(livingQuery)
  if (!data.verified && !PREVIEW) return <Unverified heading={m.ct_title()} lede={m.ct_lede()} />
  const d = data.data
  return (
    <Shell heading={m.ct_title()} lede={m.ct_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={d.fetchedAt} />
      <Ranking items={d.items} />
      {GROUPS.map((g) => (
        <section key={g} aria-labelledby={`g-${g}`} className="mt-16">
          <h2 id={`g-${g}`} className="text-xl font-bold">
            {groups[g]()}
          </h2>
          <ul className="mt-4 grid gap-8 md:grid-cols-2">
            {d.items
              .filter((i) => i.group === g)
              .map((i) => (
                <Good key={i.id} item={i} />
              ))}
          </ul>
        </section>
      ))}
      <Energy d={d} />
      <section className="mt-16 max-w-prose">
        <h2 className="text-xl font-bold">{m.pn_unknown_title()}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
          <li>{m.ct_limit_prices()}</li>
          <li>{m.ct_limit_rent()}</li>
          <li>{m.ct_limit_trade()}</li>
        </ul>
        <p className="mt-4">
          <Link to="/saracie">{m.ct_see_basket()}</Link>
        </p>
      </section>
      <aside className="mt-16 border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.ct_source()}</p>
      </aside>
    </Shell>
  )
}

function Ranking({ items }: { items: LivingItem[] }) {
  const rows = byAnnualChange(items)
  const max = Math.max(1, ...rows.map((r) => Math.abs(Number(r.value))))
  const at = rows[0]?.item.price.month
  return (
    <section aria-labelledby="scumpiri" className="mt-14">
      <h2 id="scumpiri" className="text-xl font-bold">
        {m.ct_rank_title({ month: at ? month(at) : '' })}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.ct_rank_note()}</p>
      <ul className="mt-5 max-w-2xl space-y-3">
        {rows.map(({ item, value }) => (
          <li key={item.id}>
            <p className="flex justify-between gap-3">
              <span>{name(item)}</span>
              <span className="font-bold whitespace-nowrap tabular-nums">{signed(value)}</span>
            </p>
            <div className="mt-1 h-2 border-b border-rule">
              {/* Scăderile au doar contur, ca semnul să nu depindă de culoare. */}
              <div
                className={Number(value) < 0 ? 'h-full border border-stamp' : 'h-full bg-stamp'}
                style={{ width: `${(Math.abs(Number(value)) / max) * 100}%` }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Good({ item }: { item: LivingItem }) {
  const { ro, ue } = item.price
  const t = item.trade
  // La medicamente tonele nu spun nimic: se arată valoarea.
  const flow = (v: { eur: string; tone: string }) =>
    item.id === 'medicamente'
      ? m.ct_million_eur({ n: formatDecimal(String(Number(v.eur) / 1e6), 0, getLocale()) })
      : m.pn_tonnes({ n: whole(v.tone) })
  return (
    <li className="border-t-2 border-ink pt-3">
      <h3 className="font-bold">{name(item)}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-4">
        <div>
          <dt className="text-sm text-ink-soft">{m.ct_last_year()}</dt>
          <dd className="font-display text-2xl font-extrabold text-stamp [font-stretch:80%]">
            {signed(ro.annual)}
          </dd>
          <dd className="text-sm text-ink-soft">{m.ct_eu({ v: signed(ue.annual) })}</dd>
        </div>
        <div>
          <dt className="text-sm text-ink-soft">{m.ct_since()}</dt>
          <dd className="font-display text-2xl font-extrabold text-stamp [font-stretch:80%]">
            {signed(ro.since2021)}
          </dd>
          <dd className="text-sm text-ink-soft">{m.ct_eu({ v: signed(ue.since2021) })}</dd>
        </div>
      </dl>
      {item.level ? (
        <p className="mt-3 text-sm">
          {m.ct_level({
            what: levels[item.id]?.() ?? name(item).toLocaleLowerCase('ro-RO'),
            v: whole(item.level.value),
            year: item.level.year,
          })}
        </p>
      ) : null}
      {t ? (
        <p className="mt-2 text-sm text-ink-soft">
          {m.ct_trade({ year: t.year, out: flow(t.export), into: flow(t.import) })}
          {item.id === 'lemne' ? ` ${m.ct_trade_wood()}` : ''}
        </p>
      ) : null}
      {item.id === 'paine' ? (
        <p className="mt-2 text-sm">
          <Link to="/paine">{m.ct_see_bread()}</Link>
        </p>
      ) : null}
    </li>
  )
}

function Energy({ d }: { d: Living }) {
  const { dependency, household } = d.energy
  const locale = getLocale()
  const fuels = [
    [m.ct_dep_total(), dependency.total],
    [m.ct_dep_petrol(), dependency.petrol],
    [m.ct_dep_gaz(), dependency.gaz],
    [m.ct_dep_carbune(), dependency.carbune],
  ] as const
  return (
    <section aria-labelledby="energie" className="mt-16">
      <h2 id="energie" className="text-xl font-bold">
        {m.ct_energy_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">
        {m.ct_energy_note({ year: dependency.year })}
      </p>
      <ul className="mt-4 max-w-2xl space-y-3">
        {fuels.map(([label, v]) =>
          v ? (
            <li key={label}>
              <p className="flex justify-between gap-3">
                <span>{label}</span>
                <span className="font-bold tabular-nums">{formatPercent(v, locale, 1)}</span>
              </p>
              <div className="mt-1 h-2 border-b border-rule">
                <div
                  className="h-full bg-stamp"
                  style={{ width: `${Math.min(100, Math.max(0, Number(v)))}%` }}
                />
              </div>
            </li>
          ) : null,
        )}
      </ul>
      <dl className="mt-8 grid max-w-2xl grid-cols-2 gap-4">
        {(
          [
            [m.ct_price_curent(), household.curent],
            [m.ct_price_gaz(), household.gaz],
          ] as const
        ).map(([label, h]) => (
          <div key={label} className="border-t-2 border-ink pt-2">
            <dt className="text-sm text-ink-soft">{label}</dt>
            <dd className="font-display text-2xl font-extrabold text-stamp [font-stretch:80%]">
              {formatDecimal(h.ro, 3, locale)} €
            </dd>
            <dd className="text-sm text-ink-soft">
              {h.ue ? m.ct_eu({ v: `${formatDecimal(h.ue, 3, locale)} €` }) : ''} · {h.period}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
