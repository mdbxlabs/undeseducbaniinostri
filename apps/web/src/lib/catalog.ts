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

export async function loadCatalog(): Promise<CatalogEntry[]> {
  return Promise.all(
    DATASETS.map(async (d) => ({
      name: d.name,
      description: d.description,
      sourceId: d.sourceId,
      verified: d.sourceId === 'registru' || isVerified(d.sourceId),
      columns: d.columns,
      rows: (await d.rows()).length,
    })),
  )
}

export const getCatalog = createServerFn({ method: 'GET' }).handler(() => loadCatalog())
export const catalogQuery = queryOptions({ queryKey: ['catalog'], queryFn: () => getCatalog() })
