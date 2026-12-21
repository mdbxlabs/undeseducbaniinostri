import { createFileRoute, Link } from '@tanstack/react-router'
import { aiProviders } from '@udbn/registry'
import { LegalSections } from '../components/legal-sections'
import { Shell } from '../components/theme-page'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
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
          { id: 'mcp', title: m.ai_mcp_t, body: m.ai_mcp_b },
          {
            id: 'furnizori',
            title: m.ai_providers_t,
            body: m.ai_providers_b,
            extra: (
              <Table className="mt-3">
                <TableHeader>
                  <TableRow>
                    <TableHead>{m.ai_providers_t()}</TableHead>
                    <TableHead>{m.ai_providers_status()}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {aiProviders.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell>{p.name}</TableCell>
                      <TableCell>{p.enabled ? '' : m.ai_providers_status()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            ),
          },
          { id: 'viitor', title: m.ai_future_t, body: m.ai_future_b },
        ]}
      />
      <p className="mt-8">
        <Link to="/corecturi">{m.corr_title()}</Link>
      </p>
    </Shell>
  )
}
