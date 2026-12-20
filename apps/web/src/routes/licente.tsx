import { createFileRoute } from '@tanstack/react-router'
import { authorizeSource, resources, resourcesOf, sources } from '@udbn/registry'
import { LegalSections } from '../components/legal-sections'
import { REPO_URL } from '../components/site-footer'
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

export const Route = createFileRoute('/licente')({
  head: () => ({ meta: [{ title: `${m.lic_title()} | ${m.site_name()}` }] }),
  component: Page,
})

const level = {
  allowed: m.lic_level_allowed,
  conditional: m.lic_level_conditional,
  denied: m.lic_level_denied,
} as const

function Page() {
  // Presa are pagina ei; aici apar sursele de date, nu referințele către publicații.
  const rows = sources
    .filter((s) => s.id !== 'presa-rss')
    .map((s) => ({
      s,
      d: authorizeSource(resources, s.id, 'redistribute'),
      attribution: resourcesOf(resources, s.id)[0]?.attribution ?? null,
    }))
  return (
    <Shell heading={m.lic_title()} lede={m.lic_lede()}>
      <LegalSections
        items={[
          { id: 'cod', title: m.lic_code_t, body: m.lic_code_b },
          { id: 'date', title: m.lic_data_t, body: m.lic_data_b },
          { id: 'presa', title: m.lic_press_t, body: m.lic_press_b },
          { id: 'export', title: m.lic_export_t, body: m.lic_export_b },
          {
            id: 'terte',
            title: m.lic_third_t,
            body: m.lic_third_b,
            extra: (
              <p className="mt-2">
                <a href={`${REPO_URL}/blob/main/docs/THIRD_PARTY_NOTICES.md`}>
                  {m.lic_third_link()}
                </a>
              </p>
            ),
          },
        ]}
      />
      <h2 className="mt-12 text-xl font-bold">{m.lic_table_title()}</h2>
      <Table className="mt-3">
        <TableHeader className="max-md:sr-only">
          <TableRow className="border-b-2 border-ink">
            <TableHead>{m.lic_col_source()}</TableHead>
            <TableHead>{m.lic_col_license()}</TableHead>
            <TableHead>{m.lic_col_redistribute()}</TableHead>
            <TableHead>{m.lic_col_attribution()}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map(({ s, d, attribution }) => (
            <TableRow key={s.id} className="border-b border-rule max-md:block max-md:py-4">
              <TableCell className="max-md:block">{s.name.ro}</TableCell>
              <TableCell className="max-md:block">{s.license}</TableCell>
              <TableCell className="max-md:block">{level[d.level]()}</TableCell>
              <TableCell className="max-md:block">
                {attribution ?? m.lic_no_attribution()}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Shell>
  )
}
