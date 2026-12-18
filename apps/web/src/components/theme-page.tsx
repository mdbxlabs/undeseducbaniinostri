import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { availableMembers, compareSeries } from '../lib/countries'
import { formatDecimal, formatPercent } from '../lib/decimal'
import {
  type Indicator,
  indicatorValue,
  latestYear,
  THEMES,
  type Theme,
  themeIndicatorsQuery,
} from '../lib/indicators'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { TrendLine } from './charts/trend-line'
import { CountryPicker, shownCountries, useCompareCountries } from './country-picker'
import { PageToc } from './page-toc'
import { Collapsible } from './ui/collapsible'

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

type Compare = ReturnType<typeof compareSeries>

const title: Record<string, () => string> = {
  arope: m.soc_arope_title,
  risc_saracie: m.soc_risc_saracie_title,
  sanatate_cheltuieli: m.soc_sanatate_cheltuieli_title,
  parasire_scoala: m.soc_parasire_scoala_title,
  pensii_batranete: m.soc_pensii_batranete_title,
  pil_locuitor: m.soc_pil_locuitor_title,
  inflatie: m.soc_inflatie_title,
  autostrazi_km: m.soc_autostrazi_km_title,
  decese_rutiere: m.soc_decese_rutiere_title,
  autoturisme: m.soc_autoturisme_title,
}
const note: Record<string, () => string> = {
  arope: m.soc_arope_note,
  risc_saracie: m.soc_risc_saracie_note,
  sanatate_cheltuieli: m.soc_sanatate_cheltuieli_note,
  parasire_scoala: m.soc_parasire_scoala_note,
  pensii_batranete: m.soc_pensii_batranete_note,
  pil_locuitor: m.soc_pil_locuitor_note,
  inflatie: m.soc_inflatie_note,
  autostrazi_km: m.soc_autostrazi_km_note,
  decese_rutiere: m.soc_decese_rutiere_note,
  autoturisme: m.soc_autoturisme_note,
}
export const themeTitle: Record<Theme, () => string> = {
  saracie: m.soc_theme_saracie_title,
  sanatate: m.soc_theme_sanatate_title,
  educatie: m.soc_theme_educatie_title,
  pensii: m.soc_theme_pensii_title,
  economie: m.soc_theme_economie_title,
  mobilitate: m.soc_theme_mobilitate_title,
}
export const themeLede: Record<Theme, () => string> = {
  saracie: m.soc_theme_saracie_lede,
  sanatate: m.soc_theme_sanatate_lede,
  educatie: m.soc_theme_educatie_lede,
  pensii: m.soc_theme_pensii_lede,
  economie: m.soc_theme_economie_lede,
  mobilitate: m.soc_theme_mobilitate_lede,
}
export const themePath = {
  saracie: '/saracie',
  sanatate: '/sanatate',
  educatie: '/educatie',
  pensii: '/pensii',
  economie: '/economie',
  mobilitate: '/mobilitate',
} as const

export function Shell({
  heading,
  lede,
  children,
}: {
  heading: string
  lede: string
  children?: React.ReactNode
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{heading}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{lede}</p>
      <PageToc />
      {children}
    </div>
  )
}

/** Avertismentul „previzualizare” și, dacă se știe, data la care s-au descărcat cifrele. */
export function PreviewBanner({ verified, fetchedAt }: { verified: boolean; fetchedAt?: string }) {
  return (
    <>
      {verified ? null : (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      )}
      {fetchedAt ? (
        <p className="mt-3 text-sm text-ink-soft">
          {m.data_fetched({ date: fetchedAt.slice(0, 10) })}
        </p>
      ) : null}
    </>
  )
}

export function Unverified({ heading, lede }: { heading: string; lede: string }) {
  return (
    <Shell heading={heading} lede={lede}>
      <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
        <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.budget_unverified_body()}</p>
      </section>
    </Shell>
  )
}

export function ThemePage({ theme, children }: { theme: Theme; children?: ReactNode }) {
  const { data } = useSuspenseQuery(themeIndicatorsQuery(theme))
  const [selected] = useCompareCountries()
  const locale = getLocale()
  const heading = themeTitle[theme]()
  const lede = themeLede[theme]()
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />
  const list = data.indicators.filter((i) => i.theme === theme)
  const available = availableMembers(list.flatMap((i) => Object.keys(i.series)))
  const compare = compareSeries(shownCountries(selected, available))
  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner
        verified={data.verified}
        fetchedAt={list
          .map((i) => i.fetchedAt)
          .sort()
          .at(-1)}
      />
      <CountryPicker available={available} />
      {list.length === 0 ? <p className="mt-10 text-ink-soft">{m.soc_chart_missing()}</p> : null}
      {list.map((ind) => (
        <IndicatorSection
          key={ind.id}
          ind={ind}
          pct={valueFormatter(ind, locale)}
          compare={compare}
        />
      ))}
      {children}
      {theme === 'sanatate' || theme === 'educatie' || theme === 'pensii' ? (
        <p className="mt-12">
          <Link to="/buget">{m.soc_see_budget()}</Link>
        </p>
      ) : null}
      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.soc_source({ datasets: [...new Set(list.map((i) => i.dataset))].join(', ') })}
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.soc_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}

/** Procentele se scriu cu „%”; indicii în PPS, ca număr întreg cu unitatea lor. */
/** Zecimale afișate pentru indicatorii care nu sunt procente. */
const DIGITS: Record<string, number> = { decese_rutiere: 1 }

export function valueFormatter(ind: Indicator, locale: 'ro' | 'en'): (v: string) => string {
  if (ind.unit.includes('%')) return (v) => formatPercent(v, locale, 1)
  const digits = DIGITS[ind.id] ?? 0
  return (v) => `${formatDecimal(v, digits, locale)} ${ind.unit}`
}

export function headline(ind: Indicator, pct: (v: string) => string) {
  const year = latestYear(ind)
  if (year === null) return null
  const ro = indicatorValue(ind, 'RO', year)
  const eu = indicatorValue(ind, 'EU27_2020', year)
  if (ro === null) return null
  return eu
    ? m.soc_headline({ year: String(year), ro: pct(ro), eu: pct(eu) })
    : m.soc_headline_no_eu({ year: String(year), ro: pct(ro) })
}

function IndicatorSection({
  ind,
  pct,
  compare,
}: {
  ind: Indicator
  pct: (v: string) => string
  compare: Compare
}) {
  const years = ind.years.filter((y) => y >= 2000)
  const h = headline(ind, pct)
  const id = `ind-${ind.id}`
  const hasData = latestYear(ind) !== null
  const maxVal = Math.max(
    ...Object.values(ind.series).flatMap((s) => Object.values(s).map((c) => Number(c[0] ?? 0))),
  )
  return (
    <section aria-labelledby={id} className="mt-14">
      <h2 id={id} className="text-xl font-bold">
        {title[ind.id]?.() ?? ind.id}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{note[ind.id]?.()}</p>
      {h ? <p className="mt-4 font-display text-xl font-bold [font-stretch:85%]">{h}</p> : null}
      {hasData ? (
        <TrendLine
          ariaLabel={title[ind.id]?.() ?? ind.id}
          format={pct}
          xTicks={years.filter((y) => y % 5 === 0)}
          yStep={maxVal > 1000 ? 10000 : maxVal > 20 ? 10 : 2}
          includeZero
          series={[
            {
              id: 'RO',
              label: m.budget_legend_ro(),
              style: 'primary',
              points: years.map((y) => ({ x: y, value: indicatorValue(ind, 'RO', y) })),
            },
            ...compare.map((c) => ({
              id: c.geo,
              label: c.label(),
              style: 'compare' as const,
              dash: c.dash,
              points: years.map((y) => ({ x: y, value: indicatorValue(ind, c.geo, y) })),
            })),
          ]}
        />
      ) : (
        <p className="mt-4 text-ink-soft">{m.soc_chart_missing()}</p>
      )}
      <Collapsible title={m.soc_table_toggle()} className="mt-4">
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[34rem] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b-2 border-ink">
                <th scope="col" className="py-2 pr-4">
                  {m.soc_col_year()}
                </th>
                <th scope="col" className="py-2 pr-4 text-right">
                  {m.budget_legend_ro()}
                </th>
                {compare.map((c) => (
                  <th key={c.geo} scope="col" className="py-2 pr-4 text-right">
                    {c.label()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...years].reverse().map((y) => (
                <tr key={y} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4">
                    {y}
                  </th>
                  <td className="py-2 pr-4 text-right">
                    {indicatorValue(ind, 'RO', y)
                      ? pct(indicatorValue(ind, 'RO', y) as string)
                      : '–'}
                  </td>
                  {compare.map((c) => {
                    const v = indicatorValue(ind, c.geo, y)
                    return (
                      <td key={c.geo} className="py-2 pr-4 text-right">
                        {v ? pct(v) : '–'}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Collapsible>
    </section>
  )
}

export { THEMES }
