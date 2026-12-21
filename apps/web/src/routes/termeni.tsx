import { createFileRoute } from '@tanstack/react-router'
import { REPO_URL } from '../components/site-footer'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/termeni')({
  head: () => ({ meta: [{ title: `${m.terms_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const SECTIONS = [
  { title: m.terms_what_t, body: m.terms_what_b },
  { title: m.terms_accuracy_t, body: m.terms_accuracy_b },
  { title: m.terms_advice_t, body: m.terms_advice_b },
  { title: m.terms_sources_t, body: m.terms_sources_b },
  { title: m.terms_license_t, body: m.terms_license_b },
  { title: m.terms_links_t, body: m.terms_links_b },
  { title: m.terms_ip_t, body: m.terms_ip_b },
  { title: m.terms_use_t, body: m.terms_use_b },
  { title: m.terms_changes_t, body: m.terms_changes_b },
] as const

function Page() {
  return (
    <Shell heading={m.terms_title()} lede={m.terms_lede()}>
      <div className="mt-10 grid max-w-prose gap-8">
        {SECTIONS.map((s) => (
          <section key={s.title()}>
            <h2 className="text-xl font-bold">{s.title()}</h2>
            <p className="mt-2 text-ink-soft">{s.body()}</p>
          </section>
        ))}
      </div>
      <p className="mt-10 max-w-prose">
        {m.legal_contact()} <a href={`${REPO_URL}/issues`}>{REPO_URL}/issues</a>
      </p>
    </Shell>
  )
}
