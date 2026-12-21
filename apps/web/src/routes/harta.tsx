import { createFileRoute, Link } from '@tanstack/react-router'
import { Shell } from '../components/theme-page'
import { isOverview, NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/harta')({
  head: () => ({ meta: [{ title: `${m.map_title()} | ${m.site_name()}` }] }),
  component: SiteMap,
})

function SiteMap() {
  return (
    <Shell heading={m.map_title()} lede={m.map_lede()}>
      <div className="mt-10 grid gap-x-12 gap-y-10 md:grid-cols-2">
        {NAV.map((s) => (
          <section key={s.id} aria-labelledby={`h-${s.id}`}>
            <h2 id={`h-${s.id}`} className="border-t-2 border-ink pt-3 text-xl font-bold">
              <Link to={s.href as never}>{s.label()}</Link>
            </h2>
            <ul className="mt-3 grid list-none gap-1 p-0">
              {s.pages
                .filter((p) => !isOverview(p))
                .map((p) => (
                  <li key={p.href}>
                    <Link to={p.href as never}>{p.label()}</Link>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>
    </Shell>
  )
}
