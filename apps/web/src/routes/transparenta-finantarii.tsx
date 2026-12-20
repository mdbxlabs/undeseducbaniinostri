import { createFileRoute, Link } from '@tanstack/react-router'
import { LegalSections } from '../components/legal-sections'
import { Shell } from '../components/theme-page'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/transparenta-finantarii')({
  head: () => ({ meta: [{ title: `${m.fund_title()} | ${m.site_name()}` }] }),
  component: Page,
})

function Page() {
  return (
    <Shell heading={m.fund_title()} lede={m.fund_lede()}>
      <LegalSections
        items={[
          { id: 'situatia', title: m.fund_now_t, body: m.fund_now_b },
          { id: 'activare', title: m.fund_future_t, body: m.fund_future_b },
          { id: 'refuz', title: m.fund_never_t, body: m.fund_never_b },
        ]}
      />
      <p className="mt-8">
        <Link to="/sustine">{m.support_title()}</Link>
      </p>
    </Shell>
  )
}
