import { formatDecimal, formatPercent } from '../lib/decimal'
import type { Indicator, PeerComparison } from '../lib/local-budgets'
import { indexToMedian } from '../lib/peers'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'
import { band, bandLabel, PeerRadar, RADAR_CAP } from './peer-radar'
import { ReportChart } from './report-chart'
import { Term } from './term'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

const label: Record<Indicator, () => string> = {
  cheltuieli_loc: m.ind_cheltuieli_loc,
  proprii_loc: m.ind_proprii_loc,
  pondere_proprii: m.ind_pondere_proprii,
  investitii_loc: m.ind_investitii_loc,
  personal_loc: m.ind_personal_loc,
}
const kindPlural = {
  municipiu: m.peers_kind_municipiu,
  oras: m.peers_kind_oras,
  comuna: m.peers_kind_comuna,
  sector: m.peers_kind_sector,
} as const

/** „Comparat cu localități similare”: valoare, mediană, interval mijlociu și poziție; fără scor. */
export function PeerSection({ data, name }: { data: PeerComparison; name: string }) {
  const locale = getLocale()
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const show = (ind: Indicator, v: string | null) =>
    v === null
      ? m.budget_missing()
      : ind === 'pondere_proprii'
        ? formatPercent(v, locale, 1)
        : m.loc_lei({ value: formatDecimal(v, 0, locale) })
  return (
    <section aria-labelledby="similare" className="mt-14">
      <h2 id="similare" className="text-xl font-bold">
        {m.peers_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">
        {m.peers_group({
          count: String(data.groupSize),
          kind: kindPlural[data.kind]().toLowerCase(),
          min: nf.format(data.populationRange[0]),
          max: nf.format(data.populationRange[1]),
          name,
        })}
      </p>
      <RadarBlock data={data} name={name} />
      <div className="mt-8 overflow-x-auto">
        <Table className="min-w-[44rem]">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.peers_col_measure()}</TableHead>
              <TableHead align="right">{name}</TableHead>
              <TableHead align="right">
                <Term id="mediana">{m.peers_col_median()}</Term>
              </TableHead>
              <TableHead align="right">
                <Term id="interval">{m.peers_col_range()}</Term>
              </TableHead>
              <TableHead align="right">{m.peers_col_position()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.metrics.map((x) => (
              <TableRow key={x.indicator} className="border-b border-rule">
                <TableHead scope="row" className="font-normal">
                  {label[x.indicator]()}
                </TableHead>
                <TableCell className="font-bold whitespace-nowrap" align="right">
                  {show(x.indicator, x.value)}
                </TableCell>
                <TableCell className="whitespace-nowrap" align="right">
                  {show(x.indicator, x.median)}
                </TableCell>
                <TableCell align="right">
                  {x.p25 !== null && x.p75 !== null
                    ? `${show(x.indicator, x.p25)} – ${show(x.indicator, x.p75)}`
                    : m.budget_missing()}
                </TableCell>
                <TableCell align="right">
                  {x.value === null || x.n === 0
                    ? x.missing > 0
                      ? m.peers_missing_only({ count: String(x.missing) })
                      : m.budget_missing()
                    : m.peers_position({
                        below: String(x.below),
                        equal: String(x.equal),
                        above: String(x.above),
                        n: String(x.n),
                        missing: x.missing ? m.peers_missing({ count: String(x.missing) }) : '',
                      })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="mt-3 max-w-prose text-sm text-ink-soft">{m.peers_note()}</p>
      <ReportChart kind="tabel" label={`${m.peers_title()}: ${name}`} />
    </section>
  )
}

function RadarBlock({ data, name }: { data: PeerComparison; name: string }) {
  const locale = getLocale()
  const axes = data.metrics.flatMap((x) => {
    const index = indexToMedian(x.value, x.median)
    return index === null ? [] : [{ id: x.indicator, label: label[x.indicator](), index }]
  })
  if (axes.length < 3) return null
  const pct = (idx: string) => {
    const [i = '0', f = '0'] = idx.split('.')
    const tenths = BigInt(i) * 10n + BigInt(f.slice(0, 1) || '0') - 1000n
    if (tenths === 0n) return m.radar_equal()
    const abs = tenths < 0n ? -tenths : tenths
    const value = formatDecimal(`${abs / 10n}.${abs % 10n}`, 1, locale)
    return tenths > 0n ? m.radar_above({ value }) : m.radar_below({ value })
  }
  return (
    <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div>
        <h3 className="font-bold">{m.radar_title()}</h3>
        <p className="mt-1 text-sm text-ink-soft">{m.radar_note()}</p>
        <PeerRadar axes={axes} name={name} />
        {axes.some((a) => Number(a.index) > RADAR_CAP) ? (
          <p className="mt-1 text-sm text-ink-soft">{m.radar_cut({ cap: String(RADAR_CAP) })}</p>
        ) : null}
        <p className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-3 w-5 border-2 border-stamp bg-stamp/20"
            />
            {m.radar_legend_place({ name })}
          </span>
          <span className="inline-flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block w-5 border-t-2 border-dashed border-ink"
            />
            {m.radar_legend_median()}
          </span>
        </p>
      </div>
      <div>
        <h3 className="font-bold">{m.radar_distance_title()}</h3>
        <ol className="mt-3 space-y-3">
          {axes.map((a) => (
            <li key={a.id} className="border-b border-rule pb-3">
              <p className="font-bold">{a.label}</p>
              <p className="text-sm text-ink-soft">
                {bandLabel[band(a.index)]()},{' '}
                {m.radar_index({ value: formatDecimal(a.index, 1, locale) })}, {pct(a.index)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
