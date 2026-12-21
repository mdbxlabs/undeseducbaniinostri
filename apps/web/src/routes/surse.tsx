import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, Link } from '@tanstack/react-router'
import {
  createColumnHelper,
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_basic,
  tableFeatures,
  useTable,
} from '@tanstack/react-table'
import { domains } from '@udbn/registry'
import { useMemo } from 'react'
import { z } from 'zod'
import { Button } from '../components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '../components/ui/table'
import { domainLabel, type Source, sourcesQuery, statusLabel } from '../lib/sources'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

// Filtrul stă în URL, ca o listă filtrată să poată fi trimisă cuiva.
const searchSchema = z.object({ domeniu: z.enum(domains).optional().catch(undefined) })

export const Route = createFileRoute('/surse')({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(sourcesQuery),
  head: () => ({ meta: [{ title: `${m.sources_title()} | ${m.site_name()}` }] }),
  component: SourcesPage,
})

// Funcțiile tabelului se înregistrează explicit (TanStack Table v9): doar sortare.
const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  sortFns: { alphanumeric: sortFn_alphanumeric, basic: sortFn_basic },
})

const col = createColumnHelper<typeof features, Source>()

function SourcesPage() {
  const { data: sources } = useSuspenseQuery(sourcesQuery)
  const { domeniu } = Route.useSearch()
  const locale = getLocale()

  const rows = useMemo(
    () => (domeniu ? sources.filter((s) => s.domain === domeniu) : sources),
    [sources, domeniu],
  )
  const presentDomains = domains.filter((d) => sources.some((s) => s.domain === d))

  const columns = useMemo(
    () =>
      col.columns([
        col.accessor((s) => s.name[locale], {
          id: 'name',
          header: m.col_source(),
          cell: ({ row }) => {
            const s = row.original
            return (
              <>
                <a
                  href={s.url}
                  rel="noopener"
                  className="font-bold"
                  aria-label={m.open_source({ name: s.name[locale] })}
                >
                  {s.name[locale]}
                </a>
                <span className="block text-sm text-ink-soft">{s.institution}</span>
                <span className="mt-1 block text-sm text-ink-soft">{domainLabel(s.domain)}</span>
              </>
            )
          },
        }),
        col.accessor((s) => s.measures[locale], {
          id: 'measures',
          header: m.col_measures(),
          enableSorting: false,
        }),
        col.accessor((s) => s.notMeasured[locale], {
          id: 'notMeasured',
          header: m.col_not_measured(),
          enableSorting: false,
          cell: (info) => <span className="text-caution">{info.getValue()}</span>,
        }),
        col.accessor('status', {
          header: m.col_status(),
          cell: ({ row }) => {
            const s = row.original
            return (
              <>
                <span className="font-bold">{statusLabel(s.status)}</span>
                <span className="block text-sm text-ink-soft">
                  {s.verifiedAt
                    ? s.verifiedBy === 'automat'
                      ? m.verified_on_auto({ date: s.verifiedAt })
                      : m.verified_on({ date: s.verifiedAt })
                    : m.not_verified()}
                </span>
              </>
            )
          },
        }),
        col.accessor('phase', { header: m.col_phase() }),
      ]),
    [locale],
  )

  const table = useTable({
    features,
    columns,
    data: rows,
    initialState: { sorting: [{ id: 'phase', desc: false }] },
  })

  return (
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
      <h1 className="text-3xl font-extrabold [font-stretch:80%]">{m.sources_title()}</h1>
      <p className="mt-4 max-w-prose text-lg text-ink-soft">{m.sources_lede()}</p>
      <p className="mt-2 text-sm">
        <Link to="/licente">{m.lic_title()}</Link>
        {' · '}
        <Link to="/politica-editoriala">{m.editorial_title()}</Link>
      </p>

      <nav aria-label={m.sources_filter_label()} className="mt-10">
        <ul className="flex flex-wrap gap-2">
          <li>
            <FilterLink active={!domeniu} label={m.sources_all()} />
          </li>
          {presentDomains.map((d) => (
            <li key={d}>
              <FilterLink active={domeniu === d} domain={d} label={domainLabel(d)} />
            </li>
          ))}
        </ul>
      </nav>

      <p className="mt-6 text-sm text-ink-soft" aria-live="polite">
        {m.sources_count({ count: rows.length })}
      </p>

      <Table className="mt-3">
        <TableHeader className="max-md:sr-only">
          {table.getHeaderGroups().map((group) => (
            <TableRow key={group.id} className="border-b-2 border-ink">
              {group.headers.map((header) => {
                const sorted = header.column.getIsSorted()
                return (
                  <TableHead
                    key={header.id}
                    className="py-3 align-bottom text-sm font-bold"
                    aria-sort={
                      sorted === 'asc' ? 'ascending' : sorted === 'desc' ? 'descending' : undefined
                    }
                  >
                    {header.column.getCanSort() ? (
                      <Button
                        variant="legatura"
                        onClick={header.column.getToggleSortingHandler()}
                        className="decoration-rule underline-offset-4"
                        aria-label={m.sort_by({ column: String(header.column.columnDef.header) })}
                      >
                        <table.FlexRender header={header} />
                        <span aria-hidden="true">
                          {sorted === 'asc' ? ' ▲' : sorted === 'desc' ? ' ▼' : ''}
                        </span>
                      </Button>
                    ) : (
                      <table.FlexRender header={header} />
                    )}
                  </TableHead>
                )
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {table.getRowModel().rows.map((row) => (
            <TableRow key={row.id} className="border-b border-rule max-md:block max-md:py-4">
              {row.getAllCells().map((cell) => (
                <TableCell
                  key={cell.id}
                  data-label={String(cell.column.columnDef.header)}
                  className="py-4 align-top max-md:block max-md:py-1 md:max-w-[28ch] max-md:before:block max-md:before:text-sm max-md:before:font-bold max-md:before:content-[attr(data-label)] max-md:first:before:hidden"
                >
                  <table.FlexRender cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function FilterLink({
  active,
  domain,
  label,
}: {
  active: boolean
  domain?: (typeof domains)[number]
  label: string
}) {
  return (
    <Link
      to="/surse"
      search={domain ? { domeniu: domain } : {}}
      aria-current={active ? 'page' : undefined}
      className={`inline-block border px-3 py-1 text-sm no-underline ${
        active ? 'border-ink bg-ink text-paper' : 'border-ink/30 hover:border-ink'
      }`}
    >
      {label}
    </Link>
  )
}
