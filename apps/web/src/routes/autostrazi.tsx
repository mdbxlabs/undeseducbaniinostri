import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useState } from 'react'
import { ReportChart } from '../components/report-chart'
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
  addKm,
  MAP_H,
  MAP_W,
  type MotorwayView,
  motorwaysQuery,
  STATUSES,
  type Status,
} from '../lib/motorways'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/autostrazi')({
  loader: ({ context }) => context.queryClient.ensureQueryData(motorwaysQuery),
  head: () => ({
    meta: [
      { title: `${m.mw_title()} | ${m.site_name()}` },
      { name: 'description', content: m.mw_lede() },
    ],
  }),
  component: MotorwaysPage,
})

const STATUS_LABEL: Record<Status, () => string> = {
  exploatare: m.mw_status_open,
  constructie: m.mw_status_construction,
  planificat: m.mw_status_planned,
}

// O singură nuanță pentru date; starea se citește din tipul liniei, nu din culoare.
const STROKE: Record<Status, { width: number; dash?: string; opacity: number }> = {
  exploatare: { width: 2.6, opacity: 1 },
  constructie: { width: 2.2, dash: '6 4', opacity: 1 },
  planificat: { width: 1.4, dash: '1.5 3.5', opacity: 0.8 },
}

const nf = new Intl.NumberFormat('ro-RO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
const kmText = (value: string) => m.mw_km({ value: nf.format(Number(value)) })

function MotorwaysPage() {
  const { data } = useSuspenseQuery(motorwaysQuery)
  const heading = m.mw_title()
  const lede = m.mw_lede()
  if (!data) {
    return (
      <Shell heading={heading} lede={lede}>
        <p className="mt-10 max-w-prose">{m.mw_missing()}</p>
      </Shell>
    )
  }
  if (!data.verified && !PREVIEW) return <Unverified heading={heading} lede={lede} />
  return (
    <Shell heading={heading} lede={lede}>
      <PreviewBanner verified={data.verified} fetchedAt={data.fetchedAt ?? undefined} />
      <Totals d={data} />
      <MotorwayMap d={data} />
      <RoadsTable d={data} />
      <Limits d={data} />
    </Shell>
  )
}

function Totals({ d }: { d: MotorwayView }) {
  const open = addKm(d.totals.autostrada.exploatare, d.totals.drum_expres.exploatare)
  const building = addKm(d.totals.autostrada.constructie, d.totals.drum_expres.constructie)
  return (
    <dl className="mt-10 grid max-w-3xl gap-6 sm:grid-cols-3">
      <div>
        <dt className="text-sm text-ink-soft">{m.mw_total_open()}</dt>
        <dd className="text-3xl font-extrabold tabular-nums">{kmText(open)}</dd>
        <dd className="text-sm text-ink-soft">
          {m.mw_total_split({
            motorways: kmText(d.totals.autostrada.exploatare),
            expressways: kmText(d.totals.drum_expres.exploatare),
          })}
        </dd>
      </div>
      <div>
        <dt className="text-sm text-ink-soft">{m.mw_total_construction()}</dt>
        <dd className="text-3xl font-extrabold tabular-nums">{kmText(building)}</dd>
      </div>
      <div>
        <dt className="text-sm text-ink-soft">{m.mw_total_planned()}</dt>
        <dd className="text-3xl font-extrabold tabular-nums">
          {kmText(
            addKm(
              addKm(d.totals.autostrada.planificat, d.totals.drum_expres.planificat),
              d.unnamedKm.planificat,
            ),
          )}
        </dd>
      </div>
    </dl>
  )
}

function MotorwayMap({ d }: { d: MotorwayView }) {
  const [focus, setFocus] = useState<string | null>(null)
  const refs = d.roads.map((r) => r.ref)
  return (
    <section aria-labelledby="harta" className="mt-14">
      <h2 id="harta" className="text-xl font-bold">
        {m.mw_map_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.mw_map_note()}</p>
      <figure className="mt-4">
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="w-full max-w-4xl"
          role="img"
          aria-label={m.mw_map_aria()}
        >
          <g fill="var(--color-paper-deep)" stroke="var(--color-rule)" strokeWidth={0.6}>
            {d.counties.map((p, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: contururile au ordinea fixă din fișier
              <path key={i} d={p} />
            ))}
          </g>
          <g fill="none" stroke="var(--color-stamp)" strokeLinecap="round" strokeLinejoin="round">
            {STATUSES.flatMap((s) =>
              d.lines
                .filter((l) => l.status === s)
                .map((l, i) => (
                  <path
                    // biome-ignore lint/suspicious/noArrayIndexKey: liniile nu au alt identificator stabil
                    key={`${s}-${i}`}
                    d={l.d}
                    strokeWidth={STROKE[s].width}
                    strokeDasharray={STROKE[s].dash}
                    opacity={focus && l.ref !== focus ? 0.15 : STROKE[s].opacity}
                  />
                )),
            )}
          </g>
        </svg>
        <figcaption className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          {STATUSES.map((s) => (
            <span key={s} className="inline-flex items-center gap-2">
              <svg width="34" height="8" aria-hidden="true">
                <line
                  x1="2"
                  y1="4"
                  x2="32"
                  y2="4"
                  stroke="var(--color-stamp)"
                  strokeWidth={STROKE[s].width}
                  strokeDasharray={STROKE[s].dash}
                  strokeLinecap="round"
                />
              </svg>
              {STATUS_LABEL[s]()}
            </span>
          ))}
          <span className="text-ink-soft">{d.attribution}</span>
        </figcaption>
        <fieldset className="mt-4 flex flex-wrap gap-2">
          <legend className="sr-only">{m.mw_focus_label()}</legend>
          <button
            type="button"
            aria-pressed={focus === null}
            onClick={() => setFocus(null)}
            className="min-h-11 border border-ink px-3 aria-pressed:bg-ink aria-pressed:text-paper"
          >
            {m.mw_focus_all()}
          </button>
          {refs.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={focus === r}
              onClick={() => setFocus(focus === r ? null : r)}
              className="min-h-11 min-w-11 border border-ink px-3 tabular-nums aria-pressed:bg-ink aria-pressed:text-paper"
            >
              {r}
            </button>
          ))}
        </fieldset>
      </figure>
      <ReportChart
        label={m.mw_map_title()}
        values={d.roads.map((r) => `${r.ref}: ${r.km.exploatare} / ${r.km.constructie} km`)}
      />
    </section>
  )
}

function RoadsTable({ d }: { d: MotorwayView }) {
  return (
    <section aria-labelledby="pe-drumuri" className="mt-14 max-w-4xl">
      <h2 id="pe-drumuri" className="text-xl font-bold">
        {m.mw_table_title()}
      </h2>
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[36rem]">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.mw_col_road()}</TableHead>
              {STATUSES.map((s) => (
                <TableHead key={s} align="right">
                  {STATUS_LABEL[s]()}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {d.roads.map((r) => (
              <TableRow key={r.ref} className="border-b border-rule">
                <TableHead scope="row" className="font-normal">
                  <span className="font-bold">{r.ref}</span>{' '}
                  <span className="text-sm text-ink-soft">
                    {r.kind === 'autostrada' ? m.mw_kind_motorway() : m.mw_kind_expressway()}
                  </span>
                </TableHead>
                {STATUSES.map((s) => (
                  <TableCell key={s} align="right">
                    {r.km[s] === '0.0' ? '–' : kmText(r.km[s])}
                  </TableCell>
                ))}
              </TableRow>
            ))}
            <TableRow className="border-b border-rule">
              <TableHead scope="row" className="font-normal text-ink-soft">
                {m.mw_unnamed()}
              </TableHead>
              {STATUSES.map((s) => (
                <TableCell key={s} align="right" className="text-ink-soft">
                  {d.unnamedKm[s] === '0.0' ? '–' : kmText(d.unnamedKm[s])}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <p className="mt-4">
        <Link to="/drumuri">{m.mw_contracts_link()}</Link>
      </p>
    </section>
  )
}

function Limits({ d }: { d: MotorwayView }) {
  return (
    <aside aria-labelledby="limite" className="mt-14 max-w-prose border-l-4 border-rule pl-5">
      <h2 id="limite" className="text-lg font-bold">
        {m.mw_limits_title()}
      </h2>
      <ul className="mt-2 list-disc pl-5 text-ink-soft">
        <li>{m.mw_limit_source()}</li>
        <li>{m.mw_limit_length()}</li>
        <li>{m.mw_limit_status()}</li>
      </ul>
      <p className="mt-3 text-sm text-ink-soft">
        {m.mw_source_line({ date: (d.osmTimestamp ?? '').slice(0, 10) || '–' })}{' '}
        <a href={d.url} rel="noopener">
          {m.mw_source_link()}
        </a>
      </p>
    </aside>
  )
}
