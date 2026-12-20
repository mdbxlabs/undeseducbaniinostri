import { createFileRoute, Link } from '@tanstack/react-router'
import { authorizeSource, resources } from '@udbn/registry'
import { LegalSections } from '../components/legal-sections'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/politica-editoriala')({
  head: () => ({ meta: [{ title: `${m.editorial_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  const feeds = resources.filter((r) => r.sourceId === 'presa-rss')
  const approved = feeds.filter((r) => authorizeSource(resources, r.id, 'display').ok).length
  return (
    <Shell heading={m.editorial_title()} lede={m.editorial_lede()}>
      <LegalSections
        items={[
          { id: 'neutralitate', title: m.editorial_neutral_t, body: m.editorial_neutral_b },
          { id: 'separare', title: m.editorial_separate_t, body: m.editorial_separate_b },
          {
            id: 'presa',
            title: m.editorial_press_t,
            body: m.editorial_press_b,
            extra: (
              <p className="mt-2 font-bold">
                {m.editorial_press_status({ n: String(approved), total: String(feeds.length) })}
              </p>
            ),
          },
          { id: 'asociere', title: m.editorial_assoc_t, body: m.editorial_assoc_b },
          { id: 'persoane', title: m.editorial_people_t, body: m.editorial_people_b },
          { id: 'alegeri', title: m.editorial_elections_t, body: m.editorial_elections_b },
          { id: 'bani', title: m.editorial_money_t, body: m.editorial_money_b },
        ]}
      />
      <nav aria-label={m.editorial_links()} className="mt-10 max-w-prose">
        <h2 className="text-xl font-bold">{m.editorial_links()}</h2>
        <ul className="mt-2 grid gap-1">
          <li>
            <Link to="/transparenta-ai">{m.ai_title()}</Link>
          </li>
          <li>
            <Link to="/transparenta-finantarii">{m.fund_title()}</Link>
          </li>
          <li>
            <Link to="/corecturi">{m.corr_title()}</Link>
          </li>
          <li>
            <Link to="/surse">{m.nav_sources()}</Link>
          </li>
        </ul>
      </nav>
    </Shell>
  )
}
