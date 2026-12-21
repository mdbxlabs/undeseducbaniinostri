import { createFileRoute, Link } from '@tanstack/react-router'
import { MDBX_URL } from '../components/site-footer'
import { CREDITS } from '../lib/credits'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/credite')({
  head: () => ({ meta: [{ title: `${m.credits_title()} | ${m.site_name()}` }] }),
  component: CreditsPage,
})

function CreditsPage() {
  const locale = getLocale()
  const groups = [
    { status: 'folosit' as const, title: m.credits_used() },
    { status: 'prieten' as const, title: m.credits_friends() },
  ]
  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.credits_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.credits_lede()}</p>
      <p className="mt-2 max-w-prose">
        <Link to="/surse">{m.credits_official_link()}</Link>
      </p>
      {groups.map((g) => (
        <section key={g.status} aria-labelledby={g.status} className="mt-12">
          <h2 id={g.status} className="text-xl font-bold">
            {g.title}
          </h2>
          {g.status === 'prieten' ? (
            <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.credits_friends_note()}</p>
          ) : null}
          <ul className="mt-4 grid gap-6 md:grid-cols-2">
            {CREDITS.filter((c) => c.status === g.status).map((c) => (
              <li key={c.name} className="border-t-2 border-ink pt-3">
                <a href={c.url} rel="noopener" className="text-lg font-bold">
                  {c.name}
                </a>
                <span className="block text-sm text-ink-soft">{c.by}</span>
                <p className="mt-2">{c.use[locale === 'ro' ? 'ro' : 'en']}</p>
                <p className="mt-1 text-sm text-ink-soft">
                  {m.credits_license({ license: c.license })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <aside className="mt-16 max-w-prose border-t-2 border-ink pt-6">
        <h2 className="text-lg font-bold">{m.credits_rule_title()}</h2>
        <p className="mt-2 text-ink-soft">{m.credits_rule()}</p>
      </aside>
      <p className="mt-8 max-w-prose text-sm text-ink-soft">
        {m.credits_by_mdbxlabs()} <a href={MDBX_URL}>{m.credits_mdbx_site()}</a>
      </p>
    </div>
  )
}
