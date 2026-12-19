import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import type { FeatureCollection, Geometry } from 'geojson'
import { useEffect, useState } from 'react'
import { ChoroplethMap } from '../../components/charts/choropleth-map'
import { Button } from '../../components/ui/button'
import { TextField } from '../../components/ui/input'
import { SelectField } from '../../components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../../components/ui/table'
import counties from '../../data/judete.geo.json'
import regions from '../../data/regiuni.geo.json'
import { formatDecimal, formatPercent } from '../../lib/decimal'
import { INDICATORS, LIST_PAGE, listInput, localitiesQuery } from '../../lib/local-budgets'
import { indicatorLabel, kindLabel } from '../../lib/locality-labels'
import { PREVIEW } from '../../lib/preview'
import { allUatShapesQuery, type UatProps, uatShapesQuery } from '../../lib/uat-map'
import { m } from '../../paraglide/messages.js'
import { getLocale } from '../../paraglide/runtime.js'

const searchSchema = listInput.extend({
  tip: listInput.shape.tip.catch(undefined),
  indicator: listInput.shape.indicator.catch(undefined),
  ordine: listInput.shape.ordine.catch(undefined),
  pagina: listInput.shape.pagina.catch(undefined),
  nivel: listInput.shape.nivel.catch(undefined),
  regiune: listInput.shape.regiune.catch(undefined),
})

export const Route = createFileRoute('/localitati/')({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(localitiesQuery(deps)),
  head: () => ({ meta: [{ title: `${m.loc_title()} | ${m.site_name()}` }] }),
  component: LocalitiesPage,
})

const KINDS = ['municipiu', 'oras', 'comuna', 'sector'] as const
const LEVELS = ['regiuni', 'judete', 'localitati'] as const
type Level = (typeof LEVELS)[number]
type RegionProps = { region: string; name: string; counties: string[] }
const levelLabel = {
  regiuni: m.loc_level_regions,
  judete: m.loc_level_counties,
  localitati: m.loc_level_localities,
} as const

function LocalitiesPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data, isFetching } = useQuery(localitiesQuery(search))
  const level: Level = search.judet ? 'localitati' : (search.nivel ?? 'judete')
  const uatShapes = useQuery({ ...uatShapesQuery(search.judet ?? ''), enabled: !!search.judet })
  const allUats = useQuery({
    ...allUatShapesQuery,
    enabled: level === 'localitati' && !search.judet,
  })
  const locale = getLocale()
  const [text, setText] = useState(search.q ?? '')
  useEffect(() => {
    const t = setTimeout(() => {
      if ((search.q ?? '') !== text)
        navigate({
          search: (s) => ({ ...s, q: text || undefined, pagina: undefined }),
          replace: true,
        })
    }, 250)
    return () => clearTimeout(t)
  }, [text, search.q, navigate])

  if (!data) return null
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const lede = m.loc_lede({ count: nf.format(data.totalAll) })
  if (!data.verified && !PREVIEW) {
    return (
      <Shell lede={lede}>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.loc_unverified_body()}</p>
        </section>
      </Shell>
    )
  }

  const isPercent = data.indicator === 'pondere_proprii'
  const fmt = (v: string) =>
    isPercent ? formatPercent(v, locale, 1) : m.loc_lei({ value: formatDecimal(v, 0, locale) })
  const max = Math.max(1, ...data.rows.map((r) => (r.value ? Number(r.value) : 0)))
  const pages = Math.ceil(data.total / LIST_PAGE)
  const set = (patch: Record<string, unknown>) =>
    navigate({ search: (s) => ({ ...s, ...patch, pagina: undefined }) })
  const toValues = (rec: Record<string, string>) =>
    Object.fromEntries(Object.entries(rec).map(([k, v]) => [k, { value: Number(v), text: fmt(v) }]))
  const allCounties = counties as unknown as FeatureCollection<
    Geometry,
    { county: string; nuts: string }
  >
  const regionFeatures = (regions as unknown as FeatureCollection<Geometry, RegionProps>).features
  const region = search.regiune
    ? regionFeatures.find((r) => r.properties.region === search.regiune)
    : search.judet
      ? regionFeatures.find((r) => r.properties.counties.includes(search.judet as string))
      : undefined
  const countyGeo =
    level === 'judete' && search.regiune && region
      ? {
          ...allCounties,
          features: allCounties.features.filter((f) =>
            region.properties.counties.includes(f.properties.county),
          ),
        }
      : allCounties
  const uatGeo = search.judet ? uatShapes.data : allUats.data
  const mapTitle = search.judet
    ? m.loc_uat_map_title({ county: search.judet })
    : level === 'regiuni'
      ? m.loc_map_regions_title()
      : level === 'localitati'
        ? m.loc_map_all_uats_title()
        : region
          ? m.loc_map_region_counties({ name: region.properties.name })
          : m.loc_map_title()
  const mapNote =
    level === 'regiuni'
      ? m.loc_map_regions_note()
      : level === 'judete'
        ? m.loc_map_note()
        : m.loc_uat_map_note()

  return (
    <Shell lede={lede}>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <search className="mt-10 grid gap-4 md:grid-cols-[1.4fr_1fr_1fr_1.3fr_auto]">
        <TextField
          type="search"
          label={m.loc_search()}
          value={text}
          onValueChange={setText}
          placeholder={m.loc_search_placeholder()}
        />
        <Select
          label={m.loc_county()}
          value={search.judet ?? ''}
          onChange={(v) => set({ judet: v || undefined })}
          options={[
            ['', m.loc_county_all()],
            ...data.counties.map((c) => [c, c] as [string, string]),
          ]}
        />
        <Select
          label={m.loc_kind()}
          value={search.tip ?? ''}
          onChange={(v) => set({ tip: v || undefined })}
          options={[
            ['', m.loc_kind_all()],
            ...KINDS.map((k) => [k, kindLabel[k]()] as [string, string]),
          ]}
        />
        <Select
          label={m.loc_indicator()}
          value={data.indicator}
          onChange={(v) => set({ indicator: v })}
          options={INDICATORS.map((i) => [i, indicatorLabel[i]()] as [string, string])}
        />
        <Select
          label={m.loc_year()}
          value={data.year}
          onChange={(v) => set({ an: v })}
          options={[...data.years].reverse().map((y) => [y, y] as [string, string])}
        />
      </search>

      <section aria-labelledby="harta" className="mt-10">
        <nav
          aria-label={m.loc_level_label()}
          className="flex flex-wrap items-baseline gap-x-6 gap-y-2"
        >
          <span className="text-sm font-bold">{m.loc_level_label()}</span>
          {LEVELS.map((lv) => {
            const active = level === lv
            return (
              <Link
                key={lv}
                to="/localitati"
                search={(x) => ({
                  ...x,
                  nivel: lv,
                  regiune: undefined,
                  judet: undefined,
                  pagina: undefined,
                })}
                aria-current={active ? 'true' : undefined}
                className={active ? 'font-bold no-underline' : ''}
              >
                {levelLabel[lv]()}
              </Link>
            )
          })}
        </nav>
        {region || search.judet ? (
          <p className="mt-3 text-sm">
            <Link
              to="/localitati"
              search={(x) => ({ ...x, nivel: 'regiuni', regiune: undefined, judet: undefined })}
            >
              {m.loc_crumb_country()}
            </Link>
            {region ? (
              <>
                {' › '}
                <Link
                  to="/localitati"
                  search={(x) => ({
                    ...x,
                    nivel: 'judete',
                    regiune: region.properties.region,
                    judet: undefined,
                  })}
                >
                  {m.loc_crumb_region({ name: region.properties.name })}
                </Link>
              </>
            ) : null}
            {search.judet ? ` › ${m.loc_crumb_county({ name: search.judet })}` : null}
          </p>
        ) : null}

        <h2 id="harta" className="mt-4 text-xl font-bold">
          {mapTitle}: {indicatorLabel[data.indicator]().toLowerCase()}, {data.year}
        </h2>
        <p className="mt-1 max-w-prose text-sm text-ink-soft">{mapNote}</p>

        {level === 'regiuni' ? (
          <ChoroplethMap<RegionProps>
            geo={regions as unknown as FeatureCollection<Geometry, RegionProps>}
            idOf={(p) => p.region}
            nameOf={(p) => p.name}
            values={toValues(data.byRegion)}
            onSelect={(r) => set({ nivel: 'judete', regiune: r })}
            ariaLabel={mapTitle}
            missingLabel={m.budget_missing()}
            legendLabel={m.loc_map_legend()}
          />
        ) : level === 'judete' ? (
          <ChoroplethMap<{ county: string; nuts: string }>
            geo={countyGeo}
            idOf={(p) => p.county}
            nameOf={(p) => p.county}
            values={toValues(data.byCounty)}
            onSelect={(c) => set({ judet: c, nivel: undefined })}
            ariaLabel={mapTitle}
            missingLabel={m.budget_missing()}
            legendLabel={m.loc_map_legend()}
          />
        ) : uatGeo ? (
          <ChoroplethMap<UatProps>
            geo={uatGeo}
            idOf={(p) => p.siruta}
            nameOf={(p) => p.name}
            values={Object.fromEntries(
              Object.entries(data.bySiruta)
                .filter(([, v]) => v.value !== null)
                .map(([sir, v]) => [sir, { value: Number(v.value), text: fmt(v.value as string) }]),
            )}
            onSelect={(sir) => {
              const id = data.bySiruta[sir]?.id
              if (id) navigate({ to: '/localitati/$id', params: { id }, search: { an: data.year } })
            }}
            ariaLabel={mapTitle}
            missingLabel={m.budget_missing()}
            legendLabel={m.loc_map_legend()}
          />
        ) : (
          <p className="mt-6 text-sm text-ink-soft">{m.loc_uat_map_loading()}</p>
        )}
        <p className="mt-1 text-xs text-ink-soft">{counties.attribution}</p>
      </section>

      <p className="mt-10 max-w-prose text-sm text-ink-soft">{m.loc_small_note()}</p>
      <p className="mt-3 text-sm text-ink-soft" aria-live="polite">
        {m.loc_results({ count: nf.format(data.total) })}
      </p>
      <Table className={`mt-3 w-full border-collapse text-left ${isFetching ? 'opacity-60' : ''}`}>
        <TableHeader>
          <TableRow className="border-b-2 border-ink text-sm">
            <TableHead>{m.loc_col_name()}</TableHead>
            <TableHead className="max-sm:hidden">{m.loc_col_county()}</TableHead>
            <TableHead className="max-sm:hidden" align="right">
              {m.loc_col_pop()}
            </TableHead>
            <TableHead
              align="right"
              aria-sort={search.ordine === 'asc' ? 'ascending' : 'descending'}
            >
              <Button
                variant="legatura"
                className="decoration-rule underline-offset-4"
                onClick={() => set({ ordine: search.ordine === 'asc' ? undefined : 'asc' })}
                aria-label={m.loc_sort({ column: indicatorLabel[data.indicator]() })}
              >
                {indicatorLabel[data.indicator]()}
                <span aria-hidden="true">{search.ordine === 'asc' ? ' ▲' : ' ▼'}</span>
              </Button>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.rows.map((r) => (
            <TableRow key={r.id} className="border-b border-rule">
              <TableHead scope="row" className="font-normal">
                <Link
                  to="/localitati/$id"
                  params={{ id: r.id }}
                  search={{ an: data.year }}
                  className="font-bold"
                >
                  {r.name}
                </Link>
                <span className="block text-sm text-ink-soft">
                  {kindLabel[r.kind]()}
                  <span className="sm:hidden">, {r.county}</span>
                </span>
              </TableHead>
              <TableCell className="max-sm:hidden">{r.county}</TableCell>
              <TableCell className="tabular-nums max-sm:hidden" align="right">
                {r.population ? nf.format(r.population) : m.loc_missing_pop()}
              </TableCell>
              <TableCell className="tabular-nums" align="right">
                {r.value === null ? (
                  <span className="text-ink-soft">{m.budget_missing()}</span>
                ) : (
                  <span className="inline-flex items-center justify-end gap-3">
                    <span className="relative hidden h-2 w-32 sm:inline-block" aria-hidden="true">
                      <span className="absolute inset-y-0 left-0 w-px bg-ink/40" />
                      <span
                        className="absolute inset-y-0 left-0 rounded-r-[4px] bg-stamp"
                        style={{ width: `${Math.max(1.5, (Number(r.value) / max) * 100)}%` }}
                      />
                    </span>
                    <span className="w-28 font-bold">{fmt(r.value)}</span>
                  </span>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {pages > 1 ? (
        <nav
          className="mt-6 flex gap-6"
          aria-label={m.loc_results({ count: nf.format(data.total) })}
        >
          {data.page > 1 ? (
            <Link to="/localitati" search={(s) => ({ ...s, pagina: data.page - 1 })}>
              {m.inst_prev()}
            </Link>
          ) : null}
          {data.page < pages ? (
            <Link to="/localitati" search={(s) => ({ ...s, pagina: data.page + 1 })}>
              {m.inst_next()}
            </Link>
          ) : null}
        </nav>
      ) : null}
      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.budget_limits_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.loc_limits_body()}</p>
      </aside>
    </Shell>
  )
}

function Select({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  options: [string, string][]
}) {
  return (
    <SelectField
      label={label}
      value={value}
      onValueChange={onChange}
      options={options.map(([v, l]) => ({ value: v, label: l }))}
    />
  )
}

function Shell({ lede, children }: { lede: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.loc_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{lede}</p>
      {children}
    </div>
  )
}
