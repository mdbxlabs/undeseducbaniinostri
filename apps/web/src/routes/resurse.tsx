import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { BarList } from '../components/bar-list'
import { PreviewBanner, Shell, Unverified } from '../components/theme-page'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { formatDecimal } from '../lib/decimal'
import { PREVIEW } from '../lib/preview'
import { latest, mixShares, type Resources, resourcesQuery } from '../lib/resources'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/resurse')({
  loader: ({ context }) => context.queryClient.ensureQueryData(resourcesQuery),
  head: () => ({ meta: [{ title: `${m.rs_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const num = (v: string | undefined, digits = 0) =>
  v === undefined ? '–' : formatDecimal(v, digits, getLocale())
const millions = (v: string | undefined) =>
  v === undefined ? '–' : m.ct_million_eur({ n: num(String(Number(v) / 1e6)) })

const MIX: Record<string, () => string> = {
  nuclear: m.rs_mix_nuclear,
  apa: m.rs_mix_apa,
  gaz: m.rs_mix_gaz,
  carbune: m.rs_mix_carbune,
  vant: m.rs_mix_vant,
  soare: m.rs_mix_soare,
  petrol: m.rs_mix_petrol,
}

/** Trei trepte: ce producem, ce aducem, ce trimitem; legate de o linie care „curge”. */
function Flow({ steps }: { steps: { label: string; value: string; note?: string }[] }) {
  return (
    <ol className="mt-4 max-w-xl">
      {steps.map((s, i) => (
        <li key={s.label}>
          {i > 0 ? (
            <svg width="2" height="28" className="mx-auto block" aria-hidden="true">
              <line
                x1="1"
                y1="0"
                x2="1"
                y2="28"
                strokeWidth="2"
                strokeDasharray="4 4"
                className="curge stroke-stamp"
              />
            </svg>
          ) : null}
          <div className="border-2 border-ink p-3">
            <p className="text-sm text-ink-soft">{s.label}</p>
            <p className="font-display text-2xl font-extrabold text-stamp [font-stretch:80%]">
              {s.value}
            </p>
            {s.note ? <p className="text-sm text-ink-soft">{s.note}</p> : null}
          </div>
        </li>
      ))}
    </ol>
  )
}

function Energy({ d, id }: { d: Resources; id: 'gaz' | 'titei' | 'curent' }) {
  const now = latest(d.energie[id])
  if (!now) return null
  const unit = { gaz: m.rs_unit_mcm, titei: m.rs_unit_kt, curent: m.rs_unit_gwh }[id]
  const title = { gaz: m.rs_gas, titei: m.rs_oil, curent: m.rs_power }[id]
  const v = (k: string) => (now.row[k] === undefined ? '–' : unit({ n: num(now.row[k]) }))
  return (
    <section aria-labelledby={`r-${id}`} className="mt-16">
      <h2 id={`r-${id}`} className="text-xl font-bold">
        {title({ year: now.year })}
      </h2>
      <Flow
        steps={[
          { label: m.rs_produced(), value: v('productie') },
          { label: m.rs_imported(), value: v('import') },
          { label: m.rs_exported(), value: v('export') },
        ]}
      />
    </section>
  )
}

function Trade({ d, id }: { d: Resources; id: keyof Resources['comert'] }) {
  const now = latest(d.comert[id])
  if (!now) return null
  const title = {
    lemn_brut: m.rs_wood_raw,
    cherestea: m.rs_wood_sawn,
    mobila: m.rs_furniture,
    aur: m.rs_gold,
  }[id]
  const tonnes = (k: string) =>
    now.row[k] === undefined ? undefined : m.pn_tonnes({ n: num(now.row[k], id === 'aur' ? 1 : 0) })
  return (
    <div className="border-t-2 border-ink pt-3">
      <h3 className="font-bold">{title({ year: now.year })}</h3>
      <dl className="mt-2 grid grid-cols-2 gap-4">
        {(['export', 'import'] as const).map((f) => (
          <div key={f}>
            <dt className="text-sm text-ink-soft">{f === 'export' ? m.pn_out() : m.pn_in()}</dt>
            <dd className="font-display text-xl font-bold text-stamp [font-stretch:80%]">
              {millions(now.row[`${f}_eur`])}
            </dd>
            <dd className="text-sm text-ink-soft">{tonnes(`${f}_tone`)}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Page() {
  const { data } = useSuspenseQuery(resourcesQuery)
  if (!data.verified && !PREVIEW) return <Unverified heading={m.rs_title()} lede={m.rs_lede()} />
  const d = data.data
  const mix = latest(d.mix)
  const wood = latest(d.lemn)
  const years = Object.keys(d.energie.curent).sort().reverse()
  return (
    <Shell heading={m.rs_title()} lede={m.rs_lede()}>
      <PreviewBanner verified={data.verified} fetchedAt={d.fetchedAt} />
      <Energy d={d} id="gaz" />
      <Energy d={d} id="titei" />
      <Energy d={d} id="curent" />
      {mix ? (
        <section aria-labelledby="r-mix" className="mt-16">
          <h2 id="r-mix" className="text-xl font-bold">
            {m.rs_mix_title({ year: mix.year })}
          </h2>
          <BarList
            max={100}
            rows={mixShares(mix.row).map((s) => ({
              id: s.id,
              label: MIX[s.id]?.() ?? s.id,
              value: `${num(s.pct.toFixed(1), 1)} %`,
              size: s.pct,
            }))}
          />
        </section>
      ) : null}
      {wood ? (
        <section aria-labelledby="r-lemn" className="mt-16">
          <h2 id="r-lemn" className="text-xl font-bold">
            {m.rs_wood_title({ year: wood.year })}
          </h2>
          <Flow
            steps={[
              {
                label: m.rs_wood_cut(),
                value: m.rs_unit_km3({ n: num(wood.row.total) }),
                note: m.rs_wood_fuel({ n: num(wood.row.foc) }),
              },
            ]}
          />
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            <Trade d={d} id="lemn_brut" />
            <Trade d={d} id="cherestea" />
            <Trade d={d} id="mobila" />
          </div>
        </section>
      ) : null}
      <section aria-labelledby="r-aur" className="mt-16">
        <h2 id="r-aur" className="text-xl font-bold">
          {m.rs_gold_section()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.rs_gold_note()}</p>
        <div className="mt-4 max-w-xl">
          <Trade d={d} id="aur" />
        </div>
      </section>
      <section aria-labelledby="r-ani" className="mt-16">
        <h2 id="r-ani" className="text-xl font-bold">
          {m.rs_years_title()}
        </h2>
        <div className="relative mt-4 overflow-x-auto">
          <Table className="min-w-[28rem] text-sm">
            <TableHeader>
              <TableRow className="border-b-2 border-ink">
                <TableHead>{m.soc_col_year()}</TableHead>
                <TableHead align="right">{m.rs_produced()}</TableHead>
                <TableHead align="right">{m.rs_imported()}</TableHead>
                <TableHead align="right">{m.rs_exported()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {years.map((y) => (
                <TableRow key={y} className="border-b border-rule">
                  <TableHead scope="row">{y}</TableHead>
                  {['productie', 'import', 'export'].map((k) => (
                    <TableCell key={k} align="right">
                      {num(d.energie.curent[y]?.[k])}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </section>
      <section className="mt-16 max-w-prose">
        <h2 className="text-xl font-bold">{m.pn_unknown_title()}</h2>
        <p className="mt-3 text-ink-soft">{m.rs_limits()}</p>
        <p className="mt-4">
          <Link to="/costul-traiului">{m.rs_see_prices()}</Link>
        </p>
      </section>
      <aside className="mt-16 border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
        <p className="mt-2 max-w-prose text-ink-soft">{m.rs_source()}</p>
      </aside>
    </Shell>
  )
}
