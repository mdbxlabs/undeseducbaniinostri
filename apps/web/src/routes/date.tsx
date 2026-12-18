import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Collapsible } from '../components/ui/collapsible'
import { catalogQuery } from '../lib/catalog'
import { formatDecimal } from '../lib/decimal'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/date')({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({ meta: [{ title: `${m.cat_title()} | ${m.site_name()}` }] }),
  component: CatalogPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function CatalogPage() {
  const { data } = useSuspenseQuery(catalogQuery)
  const locale = getLocale()
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.cat_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.cat_lede()}</p>
      <p className="mt-4 max-w-prose text-sm text-ink-soft">{m.cat_rules()}</p>
      <ul className="mt-10 grid list-none gap-10 p-0">
        {data.map((d) => {
          const open = d.verified || PREVIEW
          return (
            <li key={d.name} className="border-t-2 border-ink pt-4">
              <h2 className="text-xl font-bold">{d.name}</h2>
              <p className="mt-2 max-w-prose text-ink-soft">{d.description}</p>
              <p className="mt-2 text-sm">
                {m.cat_rows({ n: formatDecimal(String(d.rows), 0, locale) })} ·{' '}
                {m.cat_source({ id: d.sourceId })} ·{' '}
                <strong>{d.verified ? m.cat_verified() : m.cat_unverified()}</strong>
              </p>
              {open ? (
                <p className="mt-3 flex flex-wrap gap-x-6 gap-y-1">
                  <a href={`/api/date/${d.name}?format=csv`} download>
                    {m.cat_download_csv()}
                  </a>
                  <a href={`/api/date/${d.name}?format=json`} download>
                    {m.cat_download_json()}
                  </a>
                </p>
              ) : (
                <p className="mt-3 text-sm text-ink-soft">{m.cat_not_open()}</p>
              )}
              <Collapsible title={m.cat_columns()} className="mt-3">
                <dl className="mt-3 grid max-w-3xl grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-sm">
                  {Object.entries(d.columns).map(([c, desc]) => (
                    <div key={c} className="contents">
                      <dt className="font-bold">{c}</dt>
                      <dd className="text-ink-soft">{desc}</dd>
                    </div>
                  ))}
                </dl>
              </Collapsible>
            </li>
          )
        })}
      </ul>
      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.cat_mcp_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.cat_mcp_body()}</p>
      </aside>
    </div>
  )
}
