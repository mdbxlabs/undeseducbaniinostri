import { createFileRoute, Link } from '@tanstack/react-router'
import { Identitate } from '../components/identitate'
import { LegalSections } from '../components/legal-sections'
import { REPO_URL } from '../components/site-footer'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/despre')({
  head: () => ({ meta: [{ title: `${m.about_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  return (
    <Shell heading={m.about_title()} lede={m.about_lede()}>
      <LegalSections
        items={[
          { id: 'ce', title: m.about_what_t, body: m.about_what_b },
          { id: 'independenta', title: m.about_indep_t, body: m.about_indep_b },
          { id: 'responsabilitate', title: m.about_resp_t, body: m.about_resp_b },
          { id: 'cod', title: m.about_open_t, body: m.about_open_b },
        ]}
      />
      <section aria-labelledby="cine" className="mt-8">
        <h2 id="cine" className="text-xl font-bold">
          {m.about_who_t()}
        </h2>
        <div className="mt-2">
          <Identitate />
        </div>
      </section>
      <nav aria-label={m.about_links()} className="mt-10 max-w-prose">
        <h2 className="text-xl font-bold">{m.about_links()}</h2>
        <ul className="mt-2 grid gap-1">
          <li>
            <Link to="/politica-editoriala">{m.editorial_title()}</Link>
          </li>
          <li>
            <Link to="/metodologie">{m.method_title()}</Link>
          </li>
          <li>
            <Link to="/surse">{m.nav_sources()}</Link>
          </li>
          <li>
            <Link to="/licente">{m.lic_title()}</Link>
          </li>
          <li>
            <Link to="/transparenta-ai">{m.ai_title()}</Link>
          </li>
          <li>
            <Link to="/transparenta-finantarii">{m.fund_title()}</Link>
          </li>
          <li>
            <a href={REPO_URL}>{m.footer_code()}</a>
          </li>
        </ul>
      </nav>
    </Shell>
  )
}
