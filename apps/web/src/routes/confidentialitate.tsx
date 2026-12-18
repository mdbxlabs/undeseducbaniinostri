import { createFileRoute } from '@tanstack/react-router'
import { REPO_URL } from '../components/site-footer'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/confidentialitate')({
  head: () => ({ meta: [{ title: `${m.priv_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const SECTIONS = [
  { title: m.priv_who_t, body: m.priv_who_b },
  { title: m.priv_data_t, body: m.priv_data_b },
  { title: m.priv_cookies_t, body: m.priv_cookies_b },
  { title: m.priv_ai_t, body: m.priv_ai_b },
  { title: m.priv_third_t, body: m.priv_third_b },
  { title: m.priv_rights_t, body: m.priv_rights_b },
] as const

function Page() {
  return (
    <Shell heading={m.priv_title()} lede={m.priv_lede()}>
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
