import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { DATASETS, isVerified } from './mcp/datasets'

export type CatalogEntry = {
  name: string
  description: string
  sourceId: string
  verified: boolean
  columns: Record<string, string>
  rows: number
}

// Numărul de rânduri cere materializarea fiecărui set de date. Le numărăm pe rând, nu în paralel
// (altfel toate seturile stau în memorie deodată și procesul depășește limita din Dokploy),
// și o singură dată pe proces: datele sunt în imagine și nu se schimbă până la imaginea următoare.
let rowCounts: Promise<Map<string, number>> | null = null

export function countRows(datasets: Pick<(typeof DATASETS)[number], 'name' | 'rows'>[] = DATASETS) {
  rowCounts ??= (async () => {
    const counts = new Map<string, number>()
    for (const d of datasets) counts.set(d.name, (await d.rows()).length)
    return counts
  })().catch((err) => {
    rowCounts = null
    throw err
  })
  return rowCounts
}

/** Doar pentru teste: uită numărătorile memorate. */
export function resetRowCounts() {
  rowCounts = null
}

export async function loadCatalog(): Promise<CatalogEntry[]> {
  const counts = await countRows()
  return DATASETS.map((d) => ({
    name: d.name,
    description: d.description,
    sourceId: d.sourceId,
    verified: d.sourceId === 'registru' || isVerified(d.sourceId),
    columns: d.columns,
    rows: counts.get(d.name) ?? 0,
  }))
}

export const getCatalog = createServerFn({ method: 'GET' }).handler(() => loadCatalog())
export const catalogQuery = queryOptions({ queryKey: ['catalog'], queryFn: () => getCatalog() })
