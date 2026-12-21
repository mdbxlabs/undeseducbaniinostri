import { queryOptions, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { LegalSections } from '../components/legal-sections'
import { REPO_URL } from '../components/site-footer'
import { Shell } from '../components/theme-page'
import { IDENTITATE } from '../lib/identitate'
import { loadRectificari } from '../lib/rectificari'
import { m } from '../paraglide/messages.js'

const getLog = createServerFn({ method: 'GET' }).handler(() => loadRectificari())
const logQuery = queryOptions({ queryKey: ['rectificari'], queryFn: () => getLog() })

export const Route = createFileRoute('/suport')({
  loader: ({ context }) => context.queryClient.ensureQueryData(logQuery),
  head: () => ({ meta: [{ title: `${m.sup_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  const { data: log } = useSuspenseQuery(logQuery)
  return (
    <Shell heading={m.sup_title()} lede={m.sup_lede()}>
      <LegalSections
        items={[
          {
            id: 'cum',
            title: m.sup_how_t,
            body: m.sup_how_b,
            extra: (
              <p className="mt-3">
                <a href={`${REPO_URL}/issues/new?template=eroare-date.yml`} className="font-bold">
                  {m.sup_form()}
                </a>
              </p>
            ),
          },
          { id: 'proces', title: m.sup_process_t, body: m.sup_process_b },
        ]}
      />
      <section aria-labelledby="contact" className="mt-8 max-w-prose">
        <h2 id="contact" className="text-xl font-bold">
          {m.sup_contact_t()}
        </h2>
        <p className="mt-2">
          {IDENTITATE.contact ? (
            <a href={`mailto:${IDENTITATE.contact}`}>{IDENTITATE.contact}</a>
          ) : (
            m.identity_missing()
          )}
        </p>
      </section>
      <section aria-labelledby="mcp" className="mt-8 max-w-prose">
        <h2 id="mcp" className="text-xl font-bold">
          {m.sup_mcp_t()}
        </h2>
        <p className="mt-2">
          {m.sup_mcp_b()} <Link to="/mcp">{m.footer_mcp()}</Link>
        </p>
      </section>
      <section aria-labelledby="cronologie" className="mt-10 max-w-prose">
        <h2 id="cronologie" className="text-xl font-bold">
          {m.sup_log_t()}
        </h2>
        {log.length === 0 ? (
          <p className="mt-2 text-ink-soft">{m.sup_log_empty()}</p>
        ) : (
          <ul className="mt-2 grid gap-3">
            {log.map((e) => (
              <li key={`${e.date}-${e.page}-${e.what}`} className="border-b border-rule pb-3">
                <p className="font-bold">
                  {e.date} · {e.page}
                </p>
                <p>{e.what}</p>
                <p className="text-sm text-ink-soft">
                  {m.sup_log_decision()}: {e.decision} · {e.source}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </Shell>
  )
}
