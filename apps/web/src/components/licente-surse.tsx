import { authorizeSource, resources, resourcesOf, sources } from '@udbn/registry'
import { m } from '../paraglide/messages.js'
import { LegalSections } from './legal-sections'
import { REPO_URL } from './site-footer'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table'

const level = {
  allowed: m.lic_level_allowed,
  conditional: m.lic_level_conditional,
  denied: m.lic_level_denied,
} as const

/** Licența codului, regimul datelor și condițiile de redistribuire ale fiecărei surse. */
export function LicenteSurse() {
  const rows = sources.map((s) => ({
    s,
    d: authorizeSource(resources, s.id, 'redistribute'),
    attribution: resourcesOf(resources, s.id)[0]?.attribution ?? null,
  }))
  return (
    <section aria-labelledby="licente" className="mt-16">
      <h2 id="licente" className="text-2xl font-bold">
        {m.lic_title()}
      </h2>
      <p className="mt-2 max-w-prose text-ink-soft">{m.lic_lede()}</p>
      <LegalSections
        level={3}
        items={[
          { id: 'licenta-cod', title: m.lic_code_t, body: m.lic_code_b },
          { id: 'licenta-date', title: m.lic_data_t, body: m.lic_data_b },
          { id: 'licenta-export', title: m.lic_export_t, body: m.lic_export_b },
          {
            id: 'licenta-terte',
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
      <h3 className="mt-10 text-xl font-bold">{m.lic_table_title()}</h3>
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
    </section>
  )
}
