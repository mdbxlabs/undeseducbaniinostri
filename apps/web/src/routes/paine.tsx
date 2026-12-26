import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { TrendLine } from '../components/charts/trend-line'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import {
  type Bread,
  breadQuery,
  breadYear,
  eurPerTonne,
  priceYears,
  rebased,
  type Trade,
} from '../lib/bread'
import { formatDecimal } from '../lib/decimal'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const BASE = 2021

export const Route = createFileRoute('/paine')({
  loader: ({ context }) => context.queryClient.ensureQueryData(breadQuery),
  head: () => ({ meta: [{ title: `${m.pn_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  const { data } = useSuspenseQuery(breadQuery)
  if (!data.verified && !PREVIEW) return <Unverified heading={m.pn_title()} lede={m.pn_lede()} />
  const d = data.data
  const year = breadYear(d)
  return (
    <Shell heading={m.pn_title()} lede={m.pn_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={d.fetchedAt} />
      <Chain d={d} year={year} />
      <Prices d={d} />
      <Years d={d} />
      <section className="mt-16 max-w-prose">
        <h2 className="text-xl font-bold">{m.pn_unknown_title()}</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-ink-soft">
          <li>{m.pn_unknown_margins()}</li>
          <li>{m.pn_unknown_costs()}</li>
          <li>{m.pn_unknown_origin()}</li>
        </ul>
        <p className="mt-4">
          <Link to="/economie">{m.pn_see_inflation()}</Link>
        </p>
      </section>
      <aside className="mt-16 border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.pn_source()}</p>
      </aside>
    </Shell>
  )
}

const number = (v: string) => formatDecimal(v, 0, getLocale())
const tonnes = (t: Trade | undefined) => (t ? m.pn_tonnes({ n: number(t.tone) }) : '–')
const price = (t: Trade | undefined) => {
  const p = eurPerTonne(t)
  return p ? m.pn_per_tonne({ n: number(p) }) : ''
}

/** Legătura dintre două trepte: o linie ale cărei liniuțe curg în jos. */
function Curge() {
  return (
    <svg width="2" height="40" className="mx-auto block" aria-hidden="true">
      <line
        x1="1"
        y1="0"
        x2="1"
        y2="40"
        strokeWidth="2"
        strokeDasharray="4 4"
        className="curge stroke-stamp"
      />
    </svg>
  )
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li className="border-2 border-ink p-4">
      <h3 className="font-bold">{title}</h3>
      {children}
    </li>
  )
}

/** Ce iese și ce intră în țară la o treaptă. */
function Border({ out, into }: { out: Trade | undefined; into: Trade | undefined }) {
  return (
    <dl className="mt-3 grid grid-cols-2 gap-4">
      {(
        [
          [m.pn_out(), out],
          [m.pn_in(), into],
        ] as const
      ).map(([label, t]) => (
        <div key={label} className="border-t border-rule pt-2">
          <dt className="text-sm text-ink-soft">{label}</dt>
          <dd className="font-display text-xl font-bold text-stamp [font-stretch:80%]">
            {tonnes(t)}
          </dd>
          <dd className="text-sm text-ink-soft">{price(t)}</dd>
        </div>
      ))}
    </dl>
  )
}

function Chain({ d, year }: { d: Bread; year: number }) {
  const y = String(year)
  const { grau, faina, panificatie } = d.comert
  const harvest = d.productieMiiTone[y]
  return (
    <section aria-labelledby="drum" className="mt-14">
      <h2 id="drum" className="text-xl font-bold">
        {m.pn_chain_title({ year: y })}
      </h2>
      <ol className="mt-6 max-w-xl">
        <Step title={m.pn_step_field()}>
          <p className="mt-2 font-display text-3xl font-extrabold text-stamp [font-stretch:75%]">
            {harvest ? m.pn_thousand_tonnes({ n: number(harvest) }) : '–'}
          </p>
          <p className="text-sm text-ink-soft">{m.pn_step_field_note()}</p>
        </Step>
        <Curge />
        <Step title={m.pn_step_wheat()}>
          <Border out={grau.export[y]} into={grau.import[y]} />
        </Step>
        <Curge />
        <Step title={m.pn_step_flour()}>
          <Border out={faina.export[y]} into={faina.import[y]} />
        </Step>
        <Curge />
        <Step title={m.pn_step_bakery()}>
          <Border out={panificatie.export[y]} into={panificatie.import[y]} />
          <p className="mt-3 text-sm text-ink-soft">{m.pn_step_bakery_note()}</p>
        </Step>
      </ol>
    </section>
  )
}

function Prices({ d }: { d: Bread }) {
  const years = priceYears(d, BASE)
  const last = years.at(-1)
  if (last === undefined) return null
  const stages = [
    { id: 'ferma', label: m.pn_price_farm(), s: d.preturi.ferma, dash: '2 3', style: 'compare' },
    {
      id: 'industrie',
      label: m.pn_price_industry(),
      s: d.preturi.industrie,
      dash: '8 4',
      style: 'compare',
    },
    {
      id: 'magazin',
      label: m.pn_price_shop(),
      s: d.preturi.magazin,
      dash: undefined,
      style: 'primary',
    },
  ] as const
  const index = (v: string) => formatDecimal(v, 0, getLocale())
  return (
    <section aria-labelledby="preturi" className="mt-16">
      <h2 id="preturi" className="text-xl font-bold">
        {m.pn_prices_title({ base: String(BASE), year: String(last) })}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">
        {m.pn_prices_note({ base: String(BASE) })}
      </p>
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        {stages.map((st) => {
          const v = rebased(st.s, BASE, last)
          const change = v ? (Number(v) - 100).toFixed(1) : null
          return (
            <div key={st.id} className="border-t-2 border-ink pt-2">
              <dt className="text-sm text-ink-soft">{st.label}</dt>
              <dd className="font-display text-3xl font-extrabold text-stamp [font-stretch:75%]">
                {change
                  ? `${Number(change) > 0 ? '+' : ''}${formatDecimal(change, 1, getLocale())} %`
                  : '–'}
              </dd>
            </div>
          )
        })}
      </dl>
      <TrendLine
        ariaLabel={m.pn_prices_title({ base: String(BASE), year: String(last) })}
        format={index}
        xTicks={years}
        yStep={20}
        series={stages.map((st) => ({
          id: st.id,
          label: st.label,
          style: st.style,
          dash: st.dash,
          points: years.map((y) => ({ x: y, value: rebased(st.s, BASE, y) })),
        }))}
      />
    </section>
  )
}

function Years({ d }: { d: Bread }) {
  const years = Object.keys(d.productieMiiTone).sort().reverse()
  const { grau } = d.comert
  return (
    <section aria-labelledby="ani" className="mt-16">
      <h2 id="ani" className="text-xl font-bold">
        {m.pn_years_title()}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">{m.pn_years_note()}</p>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[34rem] text-sm">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.soc_col_year()}</TableHead>
              <TableHead align="right">{m.pn_col_harvest()}</TableHead>
              <TableHead align="right">{m.pn_col_export()}</TableHead>
              <TableHead align="right">{m.pn_col_import()}</TableHead>
              <TableHead align="right">{m.pn_col_export_price()}</TableHead>
              <TableHead align="right">{m.pn_col_import_price()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {years.map((y) => {
              const cells = [
                d.productieMiiTone[y] ? number(d.productieMiiTone[y]) : null,
                grau.export[y] ? number(grau.export[y].tone) : null,
                grau.import[y] ? number(grau.import[y].tone) : null,
                eurPerTonne(grau.export[y]),
                eurPerTonne(grau.import[y]),
              ]
              return (
                <TableRow key={y} className="border-b border-rule">
                  <TableHead scope="row">{y}</TableHead>
                  {cells.map((c, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: coloane fixe
                    <TableCell key={i} align="right">
                      {c ?? '–'}
                    </TableCell>
                  ))}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
