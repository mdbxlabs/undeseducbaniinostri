import { createFileRoute } from '@tanstack/react-router'
import { Identitate } from '../components/identitate'
import { REPO_URL } from '../components/site-footer'
import { Shell } from '../components/theme-page'
import { IDENTITATE } from '../lib/identitate'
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
  { title: m.priv_mcp_t, body: m.priv_mcp_b },
  { title: m.priv_public_t, body: m.priv_public_b },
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
      <section aria-labelledby="titular" className="mt-10">
        <h2 id="titular" className="text-xl font-bold">
          {m.priv_who_t()}
        </h2>
        <div className="mt-2">
          <Identitate />
        </div>
      </section>
      <p className="mt-8 max-w-prose">
        {IDENTITATE.contact ? (
          <a href={`mailto:${IDENTITATE.contact}`}>{IDENTITATE.contact}</a>
        ) : null}{' '}
        {m.legal_contact()} <a href={`${REPO_URL}/issues`}>{REPO_URL}/issues</a>
      </p>
    </Shell>
  )
}
