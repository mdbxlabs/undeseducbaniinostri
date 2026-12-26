import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { z } from 'zod'
import { Flow, type FlowItem } from '../components/charts/flow'
import { SplitBars, type SplitRow } from '../components/charts/split-bars'
import { TrendLine } from '../components/charts/trend-line'
import { Collapsible } from '../components/ui/collapsible'
import { SelectField } from '../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import {
  type BgcData,
  balance,
  bgcQuery,
  line,
  type Period,
  samePeriodYearBefore,
} from '../lib/bgc'
import { formatDecimal, formatPercent, shiftDecimal } from '../lib/decimal'
import { toBani } from '../lib/money'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

const searchSchema = z.object({
  perioada: z
    .string()
    .regex(/^\d{4}-\d{2}$/)
    .optional()
    .catch(undefined),
})

export const Route = createFileRoute('/executie')({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(bgcQuery),
  head: () => ({ meta: [{ title: `${m.exec_title()} | ${m.site_name()}` }] }),
  component: ExecutionPage,
})

/** Milioane lei cu șase zecimale → lei întregi, exact. */
function toLei(mil: string) {
  const [int = '0', frac = ''] = mil.split('.')
  return BigInt(int + frac.padEnd(6, '0').slice(0, 6))
}

/** Categoriile mari, restul adunat, iar deficitul apare ca sursă de finanțare. */
function flows(period: Period, bn: (mil: string) => string) {
  const amount = (key: string) => line(period, key)?.amount ?? null
  const side = (items: [string, () => string][], totalKey: string) => {
    const total = toLei(amount(totalKey) ?? '0')
    const rows = items
      .map(([key, label]) => ({ label: label(), lei: toLei(amount(key) ?? '0') }))
      .filter((r) => r.lei > 0n)
      .sort((a, b) => (b.lei > a.lei ? 1 : -1))
      .slice(0, 6)
    const rest = total - rows.reduce((s, r) => s + r.lei, 0n)
    if (rest > 0n) rows.push({ label: m.flow_rest(), lei: rest })
    return rows
  }
  const sources = side(REVENUE, 'venituri.venituri_totale')
  const uses = side(SPENDING, 'cheltuieli.cheltuieli_totale')
  const sum = (l: { lei: bigint }[]) => l.reduce((s, r) => s + r.lei, 0n)
  const gap = sum(uses) - sum(sources)
  if (gap > 0n) sources.push({ label: m.flow_deficit(), lei: gap })
  if (gap < 0n) uses.push({ label: m.flow_surplus(), lei: -gap })
  const item = (r: { label: string; lei: bigint }): FlowItem => {
    const exact = shiftDecimal(String(r.lei), 6)
    // Explicația din paranteză rămâne în listele de mai jos; în flux nu încape.
    return { label: r.label.replace(/ \(.*\)$/, ''), amount: exact, value: bn(exact) }
  }
  return { sources: sources.map(item), uses: uses.map(item) }
}

const fold = (t: string) =>
  t
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** Rânduri afișate: cheie (sau prefix de cheie) din raportul MF → etichetă. */
const SPENDING: [string, () => string][] = [
  ['cheltuieli.asistenta_sociala', m.line_asistenta],
  ['cheltuieli.cheltuieli_de_personal', m.line_personal],
  ['cheltuieli.bunuri_si_servicii', m.line_bunuri],
  ['cheltuieli.dobanzi', m.line_dobanzi],
  ['cheltuieli.proiecte_cu_finantare_din_fonduri_externe_nerambursabile', m.line_proiecte_ue],
  ['cheltuieli.proiecte_cu_finantare_din_sumele_reprezentand_asistenta', m.line_pnrr_granturi],
  [
    'cheltuieli.proiecte_cu_finantare_din_sumele_aferente_componentei_de_imprumut',
    m.line_pnrr_imprumut,
  ],
  ['cheltuieli.cheltuieli_de_capital', m.line_capital],
  ['cheltuieli.alte_transferuri', m.line_alte_transferuri],
  ['cheltuieli.subventii', m.line_subventii],
  ['cheltuieli.alte_cheltuieli', m.line_alte_cheltuieli],
]

const REVENUE: [string, () => string][] = [
  ['venituri.contributii_de_asigurari', m.line_contributii],
  ['venituri.tva', m.line_tva],
  ['venituri.impozitul_pe_salarii_si_venit', m.line_salarii],
  ['venituri.impozitul_pe_profit', m.line_profit],
  ['venituri.accize', m.line_accize],
  ['venituri.venituri_nefiscale', m.line_nefiscale],
  ['venituri.sume_primite_de_la_ue_alti_donatori_in_contul_platilor', m.line_ue],
  [
    'venituri.sume_aferente_asistentei_financiare_nerambursabile_alocate_pentru_pnrr',
    m.line_pnrr_venit,
  ],
  ['venituri.impozite_si_taxe_pe_proprietate', m.line_proprietate],
]

function ExecutionPage() {
  const { data } = useSuspenseQuery(bgcQuery)
  const { perioada } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const locale = getLocale()

  if (!data.verified && !PREVIEW) {
    return (
      <Shell>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.exec_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  const latest = data.periods[data.periods.length - 1] as Period
  const period = data.periods.find((p) => p.end.slice(0, 7) === perioada) ?? latest
  const previous = samePeriodYearBefore(data.periods, period)
  const fmtDate = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  const bn = (mil: string) => m.bn_lei({ value: formatDecimal(shiftDecimal(mil, 3), 1, locale) })
  const pct = (v: string, digits = 2) => formatPercent(v, locale, digits)

  const revenue = line(period, 'venituri.venituri_totale')
  const spending = line(period, 'cheltuieli.cheltuieli_totale')
  const bal = balance(period)
  const prevBal = previous ? balance(previous) : null

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-[40ch]">
          {revenue?.amount && spending?.amount ? (
            <p className="font-display text-2xl font-bold leading-snug [font-stretch:85%]">
              {m.exec_headline({
                date: fmtDate(period.end),
                revenue: bn(revenue.amount),
                spending: bn(spending.amount),
              })}
            </p>
          ) : null}
          {bal?.amount && bal.pib ? (
            <p className="mt-3 text-lg">
              <span className="font-bold">
                {(bal.amount.startsWith('-') ? m.exec_deficit : m.exec_surplus)({
                  amount: bn(bal.amount.replace(/^-/, '')),
                  share: pct(bal.pib.replace(/^-/, '')),
                })}
              </span>{' '}
              {previous && prevBal?.pib ? (
                <span className="text-ink-soft">
                  {m.exec_previous({ year: previous.end.slice(0, 4), share: pct(prevBal.pib) })}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
        <SelectField
          inline
          label={m.exec_period_label()}
          value={period.end.slice(0, 7)}
          onValueChange={(v) => navigate({ search: { perioada: v } })}
          options={[...data.periods].reverse().map((p) => ({
            value: p.end.slice(0, 7),
            label: m.exec_period_option({ date: fmtDate(p.end) }),
          }))}
        />
      </div>

      <BalanceChart data={data} />

      <section aria-labelledby="flux" className="mt-14">
        <h2 id="flux" className="text-xl font-bold">
          {m.flow_title()}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.flow_note()}</p>
        <Flow title={m.flow_title()} {...flows(period, bn)} />
      </section>

      <Breakdown
        id="cheltuieli"
        title={m.exec_spending_title()}
        items={SPENDING}
        period={period}
        previous={previous}
        fmtDate={fmtDate}
        bn={bn}
      />
      <Breakdown
        id="venituri"
        title={m.exec_revenue_title()}
        items={REVENUE}
        period={period}
        previous={previous}
        fmtDate={fmtDate}
        bn={bn}
      />

      <FullTable period={period} />

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.exec_source_body({ date: fmtDate(period.fetchedAt.slice(0, 10)) })}
          </p>
          <p className="mt-2 break-all text-sm text-ink-soft">
            {m.budget_source_hash({ hash: period.sha256 })}
          </p>
          <p className="mt-2 flex flex-wrap gap-x-5">
            <a href={period.url}>{m.exec_source_file()}</a>
            <a href="https://mfinante.gov.ro/domenii/bugetul-de-stat/informatii-executie-bugetara">
              {m.exec_source_list()}
            </a>
          </p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.budget_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.exec_limits_body()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.exec_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.exec_lede()}</p>
      {children}
    </div>
  )
}

const DASHES = ['5 4', '1.5 4', '8 3 2 3']

function BalanceChart({ data }: { data: BgcData }) {
  const locale = getLocale()
  const years = [...new Set(data.periods.map((p) => Number(p.end.slice(0, 4))))].sort()
  const current = years[years.length - 1]
  const monthName = (mth: number) =>
    new Date(Date.UTC(2026, mth - 1, 15)).toLocaleDateString(locale === 'ro' ? 'ro-RO' : 'en-GB', {
      month: 'short',
    })
  const series = [...years].reverse().map((yr, i) => ({
    id: String(yr),
    label: String(yr),
    style: (yr === current ? 'primary' : 'compare') as 'primary' | 'compare',
    dash: DASHES[(i - 1) % DASHES.length],
    points: Array.from({ length: 12 }, (_, k) => {
      const p = data.periods.find((x) =>
        x.end.startsWith(`${yr}-${String(k + 1).padStart(2, '0')}`),
      )
      return { x: k + 1, value: p ? (balance(p)?.pib ?? null) : null }
    }),
  }))
  return (
    <section aria-labelledby="sold" className="mt-16">
      <h2 id="sold" className="text-xl font-bold">
        {m.exec_trend_title()}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">{m.exec_trend_note()}</p>
      <TrendLine
        ariaLabel={m.exec_trend_title()}
        series={series}
        format={(v) => formatPercent(v, locale, 2)}
        xTicks={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]}
        xFormat={monthName}
        hoverTitle={monthName}
        yStep={2}
        includeZero
      />
    </section>
  )
}

function Breakdown({
  id,
  title,
  items,
  period,
  previous,
  fmtDate,
  bn,
}: {
  id: string
  title: string
  items: [string, () => string][]
  period: Period
  previous: Period | null
  fmtDate: (iso: string) => string
  bn: (mil: string) => string
}) {
  const locale = getLocale()
  const rows: SplitRow[] = items
    .map(([key, label]) => {
      const cur = line(period, key)
      const prev = previous ? line(previous, key) : null
      const details: string[] = []
      if (cur?.pib) details.push(m.exec_tooltip_pib({ value: formatPercent(cur.pib, locale, 2) }))
      if (previous && prev?.amount)
        details.push(
          m.exec_tooltip_prev({ year: previous.end.slice(0, 4), value: bn(prev.amount) }),
        )
      return {
        code: key,
        label: label(),
        // Eticheta originală din raportul MF, doar dacă spune altceva decât numele afișat.
        description: cur && fold(cur.label) !== fold(label()) ? cur.label : '',
        share: cur?.amount ?? null,
        compare: prev?.amount ?? null,
        details,
        shareText: cur?.amount ? formatDecimal(shiftDecimal(cur.amount, 3), 1, locale) : '',
      }
    })
    .filter((r) => r.share !== null)
    .sort((a, b) => Number(b.share) - Number(a.share))
  const max = Math.max(...rows.flatMap((r) => [Number(r.share ?? 0), Number(r.compare ?? 0)]))
  return (
    <section aria-labelledby={id} className="mt-16">
      <h2 id={id} className="text-xl font-bold">
        {title}
      </h2>
      <p className="mt-1 text-sm text-ink-soft">
        {previous
          ? m.exec_bars_note({ date: fmtDate(period.end), year: previous.end.slice(0, 4) })
          : m.exec_bars_note_single({ date: fmtDate(period.end) })}
      </p>
      <SplitBars
        rows={rows}
        max={max}
        compareLabel={previous?.end.slice(0, 4) ?? ''}
        missingLabel={m.budget_missing()}
      />
    </section>
  )
}

function FullTable({ period }: { period: Period }) {
  const locale = getLocale()
  return (
    <Collapsible title={m.exec_table_toggle()} className="mt-12">
      <div className="mt-4 overflow-x-auto">
        <Table className="min-w-[32rem] text-sm">
          <TableHeader>
            <TableRow className="border-b-2 border-ink">
              <TableHead>{m.exec_col_line()}</TableHead>
              <TableHead align="right">{m.exec_col_amount()}</TableHead>
              <TableHead align="right">{m.exec_col_pib()}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {period.lines.map(([key, label, amount, pib]) => (
              <TableRow key={key} className="border-b border-rule">
                <TableHead scope="row" className="py-1.5 font-normal">
                  {label}
                </TableHead>
                <TableCell className="py-1.5" align="right">
                  {amount === null ? m.budget_missing() : formatDecimal(amount, 1, locale)}
                </TableCell>
                <TableCell className="py-1.5" align="right">
                  {pib === null ? m.budget_missing() : formatDecimal(pib, 2, locale)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Collapsible>
  )
}
