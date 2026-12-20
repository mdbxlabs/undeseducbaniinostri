import { authorizeSource, resources, sources } from '@udbn/registry'

/**
 * Build de previzualizare (`VITE_PREVIEW=1`, sau dezvoltare locală): arată și sursele
 * neverificate, cu banda „Previzualizare”. Producția se construiește fără el.
 */
export const PREVIEW: boolean = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

/**
 * O sursă apare pe site doar dacă e `activ`, are `verifiedAt` (AGENTS.md) și politica ei de
 * resurse (`packages/registry/politici.json`) permite afișarea. O sursă blocată sau în carantină
 * dispare din toate paginile, din API și din MCP, fără alte modificări.
 */
export function isSourceActive(id: string): boolean {
  const s = sources.find((x) => x.id === id)
  return (
    s?.status === 'activ' && s.verifiedAt !== null && authorizeSource(resources, id, 'display').ok
  )
}

/** Datele brute ale unei surse pot fi oferite la descărcare (API, CSV/JSON, MCP) doar dacă politica o permite. */
export function isRedistributable(id: string): boolean {
  return authorizeSource(resources, id, 'redistribute').ok
}
