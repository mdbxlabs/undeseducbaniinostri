import { createFileRoute, Link } from '@tanstack/react-router'
import { LegalSections } from '../components/legal-sections'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/transparenta-ai')({
  head: () => ({ meta: [{ title: `${m.ai_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  return (
    <Shell heading={m.ai_title()} lede={m.ai_lede()}>
      <LegalSections
        items={[
          { id: 'clasificare', title: m.ai_class_t, body: m.ai_class_b },
          { id: 'limite', title: m.ai_limits_t, body: m.ai_limits_b },
          { id: 'ban', title: m.ai_ban_t, body: m.ai_ban_b },
          { id: 'viitor', title: m.ai_future_t, body: m.ai_future_b },
        ]}
      />
      <p className="mt-8">
        <Link to="/corecturi">{m.corr_title()}</Link>
      </p>
    </Shell>
  )
}
