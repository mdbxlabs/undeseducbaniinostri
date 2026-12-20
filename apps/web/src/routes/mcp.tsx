import { createFileRoute, Link } from '@tanstack/react-router'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/mcp')({
  head: () => ({
    meta: [
      { title: `${m.mcp_title()} | ${m.site_name()}` },
      { name: 'description', content: m.mcp_lede() },
    ],
  }),
  component: Page,
})

const ENDPOINT = 'https://undeseducbaniinostri.ro/api/mcp'

const CLIENTS = [
  m.mcp_claude,
  m.mcp_chatgpt,
  m.mcp_perplexity,
  m.mcp_mistral,
  m.mcp_cursor,
  m.mcp_vscode,
  m.mcp_gemini,
]

function Page() {
  return (
    <Shell heading={m.mcp_title()} lede={m.mcp_lede()}>
      <div className="mt-10 grid max-w-prose gap-8">
        <section aria-labelledby="adresa">
          <h2 id="adresa" className="text-xl font-bold">
            {m.mcp_endpoint_t()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.mcp_endpoint_b()}</p>
          <pre className="mt-3 overflow-x-auto border border-ink/30 bg-paper-deep p-3 text-sm">
            <code>{ENDPOINT}</code>
          </pre>
        </section>
        <section aria-labelledby="clienti">
          <h2 id="clienti" className="text-xl font-bold">
            {m.mcp_clients_t()}
          </h2>
          <ul className="mt-2 list-disc pl-5 text-ink-soft">
            {CLIENTS.map((c) => (
              <li key={c()}>{c()}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-ink-soft">{m.mcp_clients_note()}</p>
        </section>
        <section aria-labelledby="unelte">
          <h2 id="unelte" className="text-xl font-bold">
            {m.mcp_tools_t()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.mcp_tools_b()}</p>
        </section>
        <section aria-labelledby="competente">
          <h2 id="competente" className="text-xl font-bold">
            {m.mcp_skills_t()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.mcp_skills_b()}</p>
          <p className="mt-2">
            <a href="https://github.com/mdbxlabs/undeseducbaniinostri/tree/main/skills">
              {m.mcp_skills_link()}
            </a>
          </p>
        </section>
        <section aria-labelledby="limite">
          <h2 id="limite" className="text-xl font-bold">
            {m.mcp_limits_t()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.mcp_limits_b()}</p>
        </section>
        <section aria-labelledby="confidentialitate">
          <h2 id="confidentialitate" className="text-xl font-bold">
            {m.mcp_privacy_t()}
          </h2>
          <p className="mt-2 text-ink-soft">{m.mcp_privacy_b()}</p>
        </section>
      </div>
      <p className="mt-8">
        <Link to="/confidentialitate">{m.footer_privacy()}</Link>
        {' · '}
        <Link to="/transparenta-ai">{m.ai_title()}</Link>
      </p>
    </Shell>
  )
}
