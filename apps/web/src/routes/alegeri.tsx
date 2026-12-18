import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import type { FeatureCollection, Geometry } from 'geojson'
import { ChoroplethMap } from '../components/charts/choropleth-map'
import { SelectField } from '../components/ui/select'
import counties from '../data/judete.geo.json'
import { formatPercent } from '../lib/decimal'
import { electionsInput, electionsQuery } from '../lib/elections'
import { type UatProps, uatShapesQuery } from '../lib/uat-map'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/alegeri')({
  validateSearch: electionsInput,
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(electionsQuery(deps)),
  head: () => ({ meta: [{ title: `${m.el_title()} | ${m.site_name()}` }] }),
  component: ElectionsPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function ElectionsPage() {
  const search = Route.useSearch()
  const navigate = useNavigate({ from: Route.fullPath })
  const { data } = useQuery(electionsQuery(search))
  const uatShapes = useQuery({ ...uatShapesQuery(search.judet ?? ''), enabled: !!search.judet })
  const locale = getLocale()
  if (!data) return null
  const nf = new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB')
  const pct = (v: string | null) => (v === null ? m.budget_missing() : formatPercent(v, locale))
  const set = (patch: Record<string, string | undefined>) =>
    navigate({ search: (x) => ({ ...x, ...patch }) })

  if (!data.verified && !PREVIEW) {
    return (
      <Shell>
        <section className="mt-12 max-w-prose border-l-4 border-caution pl-5">
          <h2 className="text-lg font-bold">{m.budget_unverified_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.el_unverified_body()}</p>
        </section>
      </Shell>
    )
  }
  const max = Math.max(...data.national.map((p) => Number(p.share ?? 0)), 1)
  const shareValues = (rec: Record<string, string | null>) =>
    Object.fromEntries(
      Object.entries(rec)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, { value: Number(v), text: pct(v) }]),
    )

  return (
    <Shell>
      {!data.verified ? (
        <p className="mt-6 inline-block bg-caution px-3 py-1 text-sm font-bold text-paper">
          {m.budget_preview_banner()}
        </p>
      ) : null}

      <search className="mt-10 grid gap-4 sm:grid-cols-2">
        <SelectField
          label={m.el_election()}
          value={data.election.slug}
          onValueChange={(v) => set({ alegere: v, partid: undefined })}
          options={data.elections.map((e) => ({ value: e.slug, label: `${e.type}: ${e.title}` }))}
        />
        <SelectField
          label={m.el_party()}
          value={data.party}
          onValueChange={(v) => set({ partid: v })}
          options={data.parties.map((p) => ({ value: p, label: p }))}
        />
      </search>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_1.4fr]">
        <section aria-labelledby="national">
          <h2 id="national" className="text-xl font-bold">
            {m.el_national()}
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            {m.el_turnout({
              present: nf.format(data.totals.present),
              eligible: nf.format(data.totals.eligible),
              turnout: pct(data.turnout),
            })}
          </p>
          <ol className="mt-4 space-y-2">
            {data.national
              .filter((p) => Number(p.share ?? 0) >= 1)
              .map((p) => (
                <li key={p.name} className="grid grid-cols-[6rem_1fr_4.5rem] items-center gap-3">
                  <span className={p.name === data.party ? 'font-bold' : ''}>{p.name}</span>
                  <span className="relative h-3" aria-hidden="true">
                    <span
                      className={`absolute inset-y-0 left-0 rounded-r ${p.name === data.party ? 'bg-stamp' : 'bg-ink/30'}`}
                      style={{ width: `${(Number(p.share ?? 0) / max) * 100}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{pct(p.share)}</span>
                </li>
              ))}
          </ol>
          <p className="mt-3 text-sm text-ink-soft">{m.el_small_parties()}</p>
        </section>

        <section aria-labelledby="harta-vot">
          {search.judet ? (
            <>
              <h2 id="harta-vot" className="text-xl font-bold">
                {m.el_map_uat({ party: data.party, county: search.judet })}
              </h2>
              <p className="mt-1 text-sm">
                <Link to="/alegeri" search={(x) => ({ ...x, judet: undefined })}>
                  {m.loc_uat_map_back()}
                </Link>
              </p>
              {uatShapes.data ? (
                <ChoroplethMap<UatProps>
                  geo={uatShapes.data}
                  idOf={(p) => p.siruta}
                  nameOf={(p) => p.name}
                  values={shareValues(data.bySiruta)}
                  onSelect={(sir) => navigate({ to: '/localitati/$id', params: { id: sir } })}
                  ariaLabel={m.el_map_uat({ party: data.party, county: search.judet })}
                  missingLabel={m.budget_missing()}
                  legendLabel={m.loc_map_legend()}
                />
              ) : (
                <p className="mt-6 text-sm text-ink-soft">{m.loc_uat_map_loading()}</p>
              )}
            </>
          ) : (
            <>
              <h2 id="harta-vot" className="text-xl font-bold">
                {m.el_map_county({ party: data.party })}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{m.el_map_note()}</p>
              <ChoroplethMap<{ county: string; nuts: string }>
                geo={
                  counties as unknown as FeatureCollection<
                    Geometry,
                    { county: string; nuts: string }
                  >
                }
                idOf={(p) => p.county}
                nameOf={(p) => p.county}
                values={shareValues(data.byCounty)}
                onSelect={(c) => set({ judet: c })}
                ariaLabel={m.el_map_county({ party: data.party })}
                missingLabel={m.budget_missing()}
                legendLabel={m.loc_map_legend()}
              />
            </>
          )}
        </section>
      </div>

      <section aria-labelledby="judete-vot" className="mt-14">
        <h2 id="judete-vot" className="text-xl font-bold">
          {m.el_counties_title()}
        </h2>
        <table className="mt-4 w-full max-w-3xl border-collapse text-left tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-sm">
              <th scope="col" className="py-2 pr-4">
                {m.inst_county_label()}
              </th>
              <th scope="col" className="py-2 pr-4">
                {m.el_leader()}
              </th>
              <th scope="col" className="py-2 text-right">
                {data.party}
              </th>
            </tr>
          </thead>
          <tbody>
            {Object.keys(data.byCounty)
              .sort((a, b) => a.localeCompare(b, 'ro'))
              .map((c) => (
                <tr key={c} className="border-b border-rule">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    <Link to="/alegeri" search={(x) => ({ ...x, judet: c })}>
                      {c}
                    </Link>
                  </th>
                  <td className="py-2 pr-4">{data.leaders[c] ?? '–'}</td>
                  <td className="py-2 text-right">{pct(data.byCounty[c] ?? null)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      <aside className="mt-16 grid gap-8 border-t-2 border-ink pt-6 md:grid-cols-2">
        <div>
          <h2 className="text-lg font-bold">{m.exec_source_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.el_source()}</p>
        </div>
        <div>
          <h2 className="text-lg font-bold">{m.proc_limits_title()}</h2>
          <p className="mt-2 text-ink-soft">{m.el_limits()}</p>
        </div>
      </aside>
    </Shell>
  )
}

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.el_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.el_lede()}</p>
      {children}
    </div>
  )
}
