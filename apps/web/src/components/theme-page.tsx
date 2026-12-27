import { useSuspenseQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { availableMembers, compareSeries } from '../lib/countries'
import { longDate } from '../lib/dates'
import { formatDecimal, formatPercent } from '../lib/decimal'
import {
  type Indicator,
  indicatorValue,
  latestYear,
  type Theme,
  themeIndicatorsQuery,
} from '../lib/indicators'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { TrendLine } from './charts/trend-line'
import { CountryPicker, shownCountries, useCompareCountries } from './country-picker'
import { PageToc } from './page-toc'
import { Basket } from './spending-basket'
import { Collapsible } from './ui/collapsible'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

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
  masina_transport: m.soc_masina_transport_title,
  autobuz_transport: m.soc_autobuz_transport_title,
  tren_transport: m.soc_tren_transport_title,
  fara_masina: m.soc_fara_masina_title,
  masini_vechi: m.soc_masini_vechi_title,
  masini_electrice: m.soc_masini_electrice_title,
  privare: m.soc_privare_title,
  saracie_copii: m.soc_saracie_copii_title,
  saracie_varstnici: m.soc_saracie_varstnici_title,
  saracie_in_munca: m.soc_saracie_in_munca_title,
  s80s20: m.soc_s80s20_title,
  gini: m.soc_gini_title,
  incalzire: m.soc_incalzire_title,
  povara_locuinta: m.soc_povara_locuinta_title,
  speranta: m.soc_speranta_title,
  mort_infantila: m.soc_mort_infantila_title,
  medici: m.soc_medici_title,
  paturi: m.soc_paturi_title,
  nevoi_medicale: m.soc_nevoi_medicale_title,
  din_buzunar: m.soc_din_buzunar_title,
  studii_superioare: m.soc_studii_superioare_title,
  neet: m.soc_neet_title,
  educatie_pib: m.soc_educatie_pib_title,
  dependenta_varstnici: m.soc_dependenta_varstnici_title,
  speranta_65: m.soc_speranta_65_title,
  somaj: m.soc_somaj_title,
  somaj_tineri: m.soc_somaj_tineri_title,
  ocupare: m.soc_ocupare_title,
  pret_nivel: m.soc_pret_nivel_title,
  pret_alimente: m.soc_pret_alimente_title,
  dependenta_energie: m.soc_dependenta_energie_title,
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
  masina_transport: m.soc_masina_transport_note,
  autobuz_transport: m.soc_autobuz_transport_note,
  tren_transport: m.soc_tren_transport_note,
  fara_masina: m.soc_fara_masina_note,
  masini_vechi: m.soc_masini_vechi_note,
  masini_electrice: m.soc_masini_electrice_note,
  privare: m.soc_privare_note,
  saracie_copii: m.soc_saracie_copii_note,
  saracie_varstnici: m.soc_saracie_varstnici_note,
  saracie_in_munca: m.soc_saracie_in_munca_note,
  s80s20: m.soc_s80s20_note,
  gini: m.soc_gini_note,
  incalzire: m.soc_incalzire_note,
  povara_locuinta: m.soc_povara_locuinta_note,
  speranta: m.soc_speranta_note,
  mort_infantila: m.soc_mort_infantila_note,
  medici: m.soc_medici_note,
  paturi: m.soc_paturi_note,
  nevoi_medicale: m.soc_nevoi_medicale_note,
  din_buzunar: m.soc_din_buzunar_note,
  studii_superioare: m.soc_studii_superioare_note,
  neet: m.soc_neet_note,
  educatie_pib: m.soc_educatie_pib_note,
  dependenta_varstnici: m.soc_dependenta_varstnici_note,
  speranta_65: m.soc_speranta_65_note,
  somaj: m.soc_somaj_note,
  somaj_tineri: m.soc_somaj_tineri_note,
  ocupare: m.soc_ocupare_note,
  pret_nivel: m.soc_pret_nivel_note,
  pret_alimente: m.soc_pret_alimente_note,
  dependenta_energie: m.soc_dependenta_energie_note,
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
          {m.data_fetched({ date: longDate(fetchedAt) })}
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
  const all = data.indicators.filter((i) => i.theme === theme)
  const basket = all.filter((i) => i.id.startsWith('cos_'))
  const list = all.filter((i) => !i.id.startsWith('cos_'))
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
      <p className="mt-2 max-w-prose text-sm text-ink-soft">{m.years_note()}</p>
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
      {basket.length ? <Basket items={basket} /> : null}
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
            {m.soc_source({ datasets: [...new Set(all.map((i) => i.dataset))].join(', ') })}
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
const DIGITS: Record<string, number> = {
  decese_rutiere: 1,
  mort_infantila: 1,
  speranta: 1,
  speranta_65: 1,
  s80s20: 1,
  gini: 1,
}

export function valueFormatter(ind: Indicator, locale: 'ro' | 'en'): (v: string) => string {
  if (ind.unit.includes('%')) return (v) => formatPercent(v, locale, 1)
  const digits = DIGITS[ind.id] ?? 0
  return (v) => `${formatDecimal(v, digits, locale)} ${ind.unit}`
}

/** Pas „rotund” de axă, ca să rămână cam cinci linii oricare ar fi unitatea. */
export function axisStep(max: number): number {
  if (!(max > 0)) return 1
  const raw = max / 5
  const power = 10 ** Math.floor(Math.log10(raw))
  const head = raw / power
  return (head <= 1 ? 1 : head <= 2 ? 2 : head <= 5 ? 5 : 10) * power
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
          yStep={axisStep(maxVal)}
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
          <Table className="min-w-[34rem] text-sm">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.soc_col_year()}</TableHead>
                <TableHead align="right">{m.budget_legend_ro()}</TableHead>
                {compare.map((c) => (
                  <TableHead key={c.geo} align="right">
                    {c.label()}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {[...years].reverse().map((y) => (
                <TableRow key={y} className="border-b border-rule">
                  <TableHead scope="row">{y}</TableHead>
                  <TableCell align="right">
                    {indicatorValue(ind, 'RO', y)
                      ? pct(indicatorValue(ind, 'RO', y) as string)
                      : '–'}
                  </TableCell>
                  {compare.map((c) => {
                    const v = indicatorValue(ind, c.geo, y)
                    return (
                      <TableCell key={c.geo} align="right">
                        {v ? pct(v) : '–'}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Collapsible>
    </section>
  )
}
