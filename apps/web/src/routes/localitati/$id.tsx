import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import type { KeyboardEvent } from 'react'
import { z } from 'zod'
import { SplitBars, type SplitRow } from '../../components/charts/split-bars'
import { StackedBars } from '../../components/charts/stacked-bars'
import { TrendLine } from '../../components/charts/trend-line'
import { PeerSection } from '../../components/peer-comparison'
import { SelectField } from '../../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table'
import { AUDIT_REPORTS_PAGE, AUDIT_REPORTS_YEAR, auditReportUrl } from '../../lib/audit-reports'
import { formatDecimal, formatPercent, shiftDecimal } from '../../lib/decimal'
import { localityQuery, peersQuery } from '../../lib/local-budgets'
import { economicLabel, functionLabel, kindGenitive, kindLabel } from '../../lib/locality-labels'
import { PREVIEW } from '../../lib/preview'
import { m } from '../../paraglide/messages.js'
import { getLocale } from '../../paraglide/runtime.js'

/** Filele fișei de localitate; alegerea rămâne în adresă (`?fila=`). */
const TAB_IDS = ['sinteza', 'buget', 'comparatie', 'contracte'] as const
type TabId = (typeof TAB_IDS)[number]

const searchSchema = z.object({
  an: z
    .preprocess((v) => (typeof v === 'number' ? String(v) : v), z.string().regex(/^\d{4}$/))
    .optional()
    .catch(undefined),
  fila: z.enum(TAB_IDS).optional().catch(undefined),
})

export const Route = createFileRoute('/localitati/$id')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ an: search.an }),
  loader: ({ context, params, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(localityQuery(params.id, deps.an)),
      context.queryClient.ensureQueryData(peersQuery(params.id, deps.an)),
    ]).then(([locality]) => locality),
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.entity.name ?? m.loc_title()} | ${m.site_name()}` }],
  }),
  component: LocalityPage,
})

function LocalityPage() {
  const { id } = Route.useParams()
  const { an, fila } = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data } = useSuspenseQuery(localityQuery(id, an))
  const { data: peers } = useSuspenseQuery(peersQuery(id, an))
  const locale = getLocale()
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')

  if (!data) {
    return (
      <Shell title={m.loc_title()}>
        <p className="mt-6">{m.loc_not_found()}</p>
      </Shell>
    )
  }
  const e = data.entity
  if (!data.verified && !PREVIEW) {
    return (
      <Shell title={e.name}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.loc_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  // Sume mari în miliarde, restul în milioane; conversia mută doar virgula (fără float).
  const money = (lei: string) =>
    (lei.replace('-', '').split('.')[0] ?? '').length > 9
      ? m.bn_lei({ value: formatDecimal(shiftDecimal(lei, 9), 2, locale) })
      : m.mil_lei({ value: formatDecimal(shiftDecimal(lei, 6), 1, locale) })
  const euro = (v: string) => m.loc_euro({ value: formatDecimal(v, 0, locale) })
  const popByYear = data.trend.flatMap((t) =>
    t.population?.source === 'tempo' ? [t.population] : [],
  )
  const popFirst = popByYear[0]
  const popLast = popByYear.at(-1)
  const pct = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 })
  const leiText = (v: string) => m.cmp_lei({ value: formatDecimal(v, 0, locale) })
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })
  const perCap = (v: string) => m.loc_lei({ value: formatDecimal(v, 0, locale) })
  const spendingPc = data.trend.find((t) => t.year === data.year)?.spendingPerCapita ?? null

  const fnRows: SplitRow[] = data.functions
    .map((f) => {
      const shown = data.population ? f.perCapita : f.amount
      return {
        code: f.code,
        label: functionLabel[f.code]?.() ?? f.code,
        description: '',
        share: shown,
        compare: data.population ? f.peerMedian : null,
        details: [
          ...(f.amount ? [money(f.amount)] : []),
          ...(f.peerMedian ? [m.loc_median({ value: perCap(f.peerMedian) })] : []),
        ],
        shareText: shown ? (data.population ? perCap(shown) : money(shown)) : '',
      }
    })
    .filter((r) => r.share !== null && Number(r.share) !== 0)
    .sort((a, b) => Number(b.share) - Number(a.share))
  const fnMax = Math.max(1, ...fnRows.flatMap((r) => [Number(r.share), Number(r.compare ?? 0)]))

  const hasProcurement = Boolean(data.procurement.length && e.cui)
  const tabs: { id: TabId; label: string }[] = [
    { id: 'sinteza', label: m.loc_tab_summary() },
    { id: 'buget', label: m.loc_tab_budget() },
    ...(peers ? [{ id: 'comparatie' as const, label: m.loc_tab_compare() }] : []),
    ...(hasProcurement ? [{ id: 'contracte' as const, label: m.loc_tab_contracts() }] : []),
  ]
  const current: TabId = tabs.some((t) => t.id === fila) && fila ? fila : 'sinteza'

  function selectTab(next: TabId) {
    navigate({ search: (prev) => ({ ...prev, fila: next }), replace: true })
    document.getElementById(`tab-${next}`)?.focus()
  }

  // Săgețile, Home și End mută între file, ca în modelul WAI-ARIA pentru tabs.
  function onTabKey(ev: KeyboardEvent<HTMLButtonElement>, i: number) {
    const n = tabs.length
    const j =
      ev.key === 'ArrowRight'
        ? (i + 1) % n
        : ev.key === 'ArrowLeft'
          ? (i - 1 + n) % n
          : ev.key === 'Home'
            ? 0
            : ev.key === 'End'
              ? n - 1
              : null
    if (j === null) return
    ev.preventDefault()
    selectTab(tabs[j]?.id ?? 'sinteza')
  }

  return (
    <Shell title={e.name}>
      <p className="mt-2 text-lg text-ink-soft">
        {data.population
          ? m.loc_detail_lede({
              kind: kindLabel[e.kind](),
              county: e.county,
              pop: nf.format(data.population.value),
              popYear: data.population.year,
            })
          : m.loc_detail_lede_nopop({ kind: kindLabel[e.kind](), county: e.county })}
      </p>
      {popFirst && popLast && popFirst.year !== popLast.year ? (
        <p className="mt-1 text-ink-soft">
          {m.loc_pop_change({
            from: nf.format(popFirst.value),
            fromYear: popFirst.year,
            to: nf.format(popLast.value),
            toYear: popLast.year,
            change: `${popLast.value > popFirst.value ? '+' : ''}${pct.format(popLast.value / popFirst.value - 1)}`,
          })}
        </p>
      ) : null}
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <div className="mt-10 flex flex-wrap items-end justify-between gap-6">
        <div className="max-w-[44ch]">
          {data.revenue && data.spending ? (
            <p className="font-display text-2xl font-bold leading-snug [font-stretch:85%]">
              {m.loc_detail_headline({
                year: data.year,
                revenue: money(data.revenue),
                spending: money(data.spending),
                perCapita: spendingPc ? perCap(spendingPc) : m.budget_missing(),
              })}
            </p>
          ) : null}
          {data.ownShare ? (
            <p className="mt-3 text-lg">
              {m.loc_detail_own({ share: formatPercent(data.ownShare, locale, 1) })}
            </p>
          ) : null}
        </div>
        <SelectField
          inline
          label={m.loc_year()}
          value={String(data.year)}
          onValueChange={(v) => navigate({ search: (prev) => ({ ...prev, an: v }) })}
          options={[...data.years].reverse().map((y) => ({ value: String(y), label: String(y) }))}
        />
      </div>

      <div
        role="tablist"
        aria-label={m.loc_tabs_label()}
        className="mt-12 flex flex-wrap gap-x-2 border-b border-ink/30"
      >
        {tabs.map((t, i) => {
          const active = t.id === current
          return (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              type="button"
              role="tab"
              aria-selected={active}
              aria-controls="fisa-panou"
              tabIndex={active ? 0 : -1}
              onClick={() => selectTab(t.id)}
              onKeyDown={(ev) => onTabKey(ev, i)}
              className={`-mb-px border-b-4 px-4 py-3 font-bold ${active ? 'border-stamp text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}
            >
              {t.label}
            </button>
          )
        })}
      </div>

      <div id="fisa-panou" role="tabpanel" aria-labelledby={`tab-${current}`} className="mt-6">
        {current === 'sinteza' ? (
          <>
            <div>
              <h2 className="text-xl font-bold">{m.loc_trend_title()}</h2>
              {data.population && data.trend.filter((t) => t.spendingPerCapita).length > 1 ? (
                <TrendLine
                  ariaLabel={m.loc_trend_chart()}
                  series={[
                    {
                      id: 'pc',
                      label: '',
                      style: 'primary',
                      points: data.trend.map((t) => ({
                        x: Number(t.year),
                        value: t.spendingPerCapita,
                      })),
                    },
                  ]}
                  format={(v) => perCap(v)}
                  xTicks={data.trend.map((t) => Number(t.year))}
                  yStep={Math.max(
                    500,
                    Math.ceil(
                      Math.max(...data.trend.map((t) => Number(t.spendingPerCapita ?? 0))) /
                        4 /
                        500,
                    ) * 500,
                  )}
                  includeZero
                />
              ) : null}
              {data.trend.filter((t) => t.own && t.revenue).length > 1 ? (
                <div className="mt-8">
                  <h3 className="text-lg font-bold">{m.loc_rev_split_title()}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{m.loc_rev_split_note()}</p>
                  <StackedBars
                    ariaLabel={m.loc_rev_split_title()}
                    data={data.trend.flatMap((t) =>
                      t.own && t.revenue
                        ? [
                            {
                              name: t.year,
                              part: Number(t.own),
                              rest: Math.max(0, Number(t.revenue) - Number(t.own)),
                            },
                          ]
                        : [],
                    )}
                  />
                </div>
              ) : null}
              <Table className="mt-4">
                <TableHeader>
                  <TableRow className="border-b-2 border-ink text-sm">
                    <TableHead>{m.loc_year()}</TableHead>
                    <TableHead align="right">{m.rev_total()}</TableHead>
                    <TableHead align="right">{m.exp_total()}</TableHead>
                    <TableHead align="right">{m.ind_cheltuieli_loc()}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.trend.map((t) => (
                    <TableRow key={t.year} className="border-b border-rule">
                      <TableHead scope="row">{t.year}</TableHead>
                      <TableCell align="right">{t.revenue ? money(t.revenue) : '–'}</TableCell>
                      <TableCell align="right">{t.spending ? money(t.spending) : '–'}</TableCell>
                      <TableCell align="right">
                        {t.spendingPerCapita ? perCap(t.spendingPerCapita) : '–'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {data.elections.length ? (
              <section aria-labelledby="vot" className="mt-14">
                <h2 id="vot" className="text-xl font-bold">
                  {m.loc_elections_title()}
                </h2>
                <div className="mt-4 grid gap-10 md:grid-cols-2">
                  {data.elections.map((el) => (
                    <div key={el.slug}>
                      <h3 className="font-bold">
                        {el.type}: {el.title}
                      </h3>
                      <p className="text-sm text-ink-soft">
                        {m.loc_elections_turnout({
                          turnout: el.turnout ? formatPercent(el.turnout, locale) : '–',
                        })}
                      </p>
                      <ol className="mt-2 space-y-1">
                        {el.parties.slice(0, 6).map((p) => (
                          <li
                            key={p.name}
                            className="grid grid-cols-[5rem_1fr_4rem] items-center gap-3"
                          >
                            <span>{p.name}</span>
                            <span className="relative h-2" aria-hidden="true">
                              <span
                                className="absolute inset-y-0 left-0 rounded-r bg-stamp"
                                style={{ width: `${Number(p.share ?? 0) * 2}%` }}
                              />
                            </span>
                            <span className="text-right tabular-nums">
                              {p.share ? formatPercent(p.share, locale) : '–'}
                            </span>
                          </li>
                        ))}
                      </ol>
                      <p className="mt-2 text-sm">
                        <Link to="/alegeri" search={{ alegere: el.slug, judet: e.county }}>
                          {m.loc_elections_map()}
                        </Link>
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        ) : null}
        {current === 'buget' ? (
          <>
            <section aria-labelledby="functii" className="mt-14">
              <h2 id="functii" className="text-xl font-bold">
                {m.loc_functions_title()}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">
                {data.population
                  ? m.loc_functions_note({
                      year: data.year,
                      group: kindGenitive[e.kind](),
                      county: e.county,
                      n: String(data.peers),
                    })
                  : m.loc_functions_note_nopop({ year: data.year })}
              </p>
              <SplitBars
                rows={fnRows}
                max={fnMax}
                compareLabel={m.loc_median_short()}
                missingLabel={m.budget_missing()}
              />
            </section>

            <section aria-labelledby="economic" className="mt-14 grid gap-10 md:grid-cols-2">
              <div>
                <h2 id="economic" className="text-xl font-bold">
                  {m.loc_economic_title()}
                </h2>
                <Table className="mt-4">
                  <TableBody>
                    {data.economic.map((x) => (
                      <TableRow key={x.code} className="border-b border-rule">
                        <TableHead scope="row" className="font-normal">
                          {economicLabel[x.code]?.() ?? x.code}
                        </TableHead>
                        <TableCell align="right">
                          {x.amount ? money(x.amount) : m.budget_missing()}
                        </TableCell>
                        <TableCell className="text-ink-soft" align="right">
                          {x.perCapita ? perCap(x.perCapita) : ''}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </section>
          </>
        ) : null}
        {current === 'comparatie' && peers ? <PeerSection data={peers} name={e.name} /> : null}
        {current === 'contracte' ? (
          data.procurement.length && e.cui ? (
            <section aria-labelledby="achizitii" className="mt-14 max-w-3xl">
              <h2 id="achizitii" className="text-xl font-bold">
                {m.loc_procurement_title()}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{m.loc_procurement_note()}</p>
              <Table className="mt-4">
                <TableHeader>
                  <TableRow className="border-b-2 border-ink text-sm">
                    <TableHead>{m.loc_year()}</TableHead>
                    <TableHead align="right">{m.proc_col_notices()}</TableHead>
                    <TableHead align="right">{m.proc_col_value()}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.procurement.map((p) => (
                    <TableRow key={p.year} className="border-b border-rule">
                      <TableHead scope="row">
                        <Link
                          to="/achizitii"
                          search={{ an: p.year, cumparator: e.cui ?? undefined }}
                        >
                          {p.year}
                        </Link>
                      </TableHead>
                      <TableCell align="right">
                        {nf.format(p.notices)}
                        {p.frameworks ? (
                          <span className="block whitespace-nowrap text-sm text-ink-soft">
                            {m.proc_frameworks_count({ count: nf.format(p.frameworks) })}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell align="right">{p.value.RON ? money(p.value.RON) : '–'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          ) : null
        ) : null}
      </div>

      {data.pnrr ? (
        <section aria-labelledby="pnrr" className="mt-16">
          <h2 id="pnrr" className="text-xl font-bold">
            {m.loc_pnrr_title()}
          </h2>
          <p className="mt-2 text-lg">
            {m.loc_pnrr_summary({
              total: leiText(data.pnrr.total),
              count: nf.format(data.pnrr.count),
              from: day(data.pnrr.from),
              to: day(data.pnrr.to),
            })}
          </p>
          <p className="mt-1 max-w-prose text-sm text-ink-soft">
            {m.loc_pnrr_note({
              files: nf.format(data.pnrr.files),
              noTotal: nf.format(data.pnrr.noTotal),
              rejected: nf.format(data.pnrr.rejected),
            })}{' '}
            <a href={data.pnrr.url}>{m.exec_source_file()}</a>
          </p>
          <Table className="mt-4 max-w-2xl">
            <TableHeader>
              <TableRow className="border-b-2 border-ink text-sm">
                <TableHead>{m.loc_pnrr_col_date()}</TableHead>
                <TableHead>{m.loc_pnrr_col_component()}</TableHead>
                <TableHead align="right">{m.loc_pnrr_col_amount()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.pnrr.recent.map((p) => (
                <TableRow key={p.key} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    {day(p.date)}
                  </TableHead>
                  <TableCell>{p.component}</TableCell>
                  <TableCell align="right">{leiText(p.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      {data.projects ? (
        <section aria-labelledby="proiecte-ue" className="mt-16">
          <h2 id="proiecte-ue" className="text-xl font-bold">
            {m.loc_eu_title()}
          </h2>
          <p className="mt-2">
            {m.loc_eu_summary({
              count: nf.format(data.projects.count),
              value: data.projects.eu ? euro(data.projects.eu) : m.budget_missing(),
            })}
          </p>
          <p className="mt-1 text-sm text-ink-soft">{m.loc_eu_note()}</p>
          <Table className="mt-4">
            <TableHeader>
              <TableRow className="border-b-2 border-ink text-sm">
                <TableHead>{m.loc_eu_col_project()}</TableHead>
                <TableHead align="right">{m.loc_eu_col_value()}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.projects.top.map((p) => (
                <TableRow key={p.id} className="border-b border-rule">
                  <TableHead scope="row" className="font-normal">
                    <a href={p.id}>{p.name}</a>
                  </TableHead>
                  <TableCell align="right">{p.eu ? euro(p.eu) : '–'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </section>
      ) : null}

      <section aria-labelledby="audit" className="mt-16 max-w-prose">
        <h2 id="audit" className="text-xl font-bold">
          {m.loc_audit_title()}
        </h2>
        <p className="mt-2 text-ink-soft">
          {m.loc_audit_body({ county: e.county, year: String(AUDIT_REPORTS_YEAR) })}
        </p>
        <p className="mt-3 flex flex-wrap gap-x-6 gap-y-2 font-bold">
          <a href={auditReportUrl(e.county)} rel="noreferrer">
            {m.loc_audit_report()}
          </a>
          <a href={AUDIT_REPORTS_PAGE} rel="noreferrer">
            {m.loc_audit_all()}
          </a>
        </p>
      </section>

      <section aria-labelledby="mai-departe" className="mt-16">
        <h2 id="mai-departe" className="text-xl font-bold">
          {m.loc_next_title()}
        </h2>
        <ul className="mt-4 flex list-none flex-wrap gap-x-8 gap-y-2 p-0 font-bold">
          {e.cui ? (
            <li>
              <Link to="/institutii/$cui" params={{ cui: e.cui }}>
                {m.loc_city_hall()}
              </Link>
            </li>
          ) : null}
          {data.countyCouncil ? (
            <li>
              <Link to="/localitati/$id" params={{ id: data.countyCouncil }}>
                {m.loc_next_county_council({ county: e.county })}
              </Link>
            </li>
          ) : null}
          {e.kind !== 'judet' ? (
            <li>
              <Link to="/compara" search={{ a: e.id }}>
                {m.cmp_with()}
              </Link>
            </li>
          ) : null}
          <li>
            <Link to="/localitati" search={{ judet: e.county, nivel: 'localitati' }}>
              {m.loc_next_county_list({ county: e.county })}
            </Link>
          </li>
        </ul>
        {data.institutions?.total ? (
          <>
            <h3 className="mt-8 font-bold">
              {m.loc_next_institutions({ count: nf.format(data.institutions.total) })}
            </h3>
            <ul className="mt-3 grid list-none gap-x-10 p-0 md:grid-cols-2">
              {data.institutions.items.map((x) => (
                <li key={x.cui} className="border-b border-rule py-2">
                  <Link to="/institutii/$cui" params={{ cui: x.cui }}>
                    {x.name}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </section>

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">
            {m.loc_source_body({ year: data.year })}{' '}
            {data.population?.source === 'tempo'
              ? m.loc_pop_source_tempo({ popYear: data.population.year })
              : data.population
                ? m.loc_pop_source_mdlpa({ popYear: data.population.year })
                : null}
          </p>
          {data.file ? (
            <>
              <p className="mt-2 break-all text-sm text-ink-soft">
                {m.budget_source_hash({ hash: data.file.sha256 })}
              </p>
              <p className="mt-2 flex flex-wrap gap-x-5">
                <a href={data.file.url}>{m.exec_source_file()}</a>
              </p>
            </>
          ) : null}
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.budget_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.loc_limits_body()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <p className="text-sm">
        <Link to="/localitati">{m.loc_back()}</Link>
      </p>
      <h1 className="mt-4 text-3xl font-extrabold [font-stretch:80%]">{title}</h1>
      {children}
    </div>
  )
}
