import { sources } from '@udbn/registry'

/**
 * Build de previzualizare (`VITE_PREVIEW=1`, sau dezvoltare locală): arată și sursele
 * neverificate, cu banda „Previzualizare”. Producția se construiește fără el.
 */
export const PREVIEW: boolean = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

/** O sursă apare pe site doar dacă e `activ` și are `verifiedAt` (AGENTS.md). */
export function isSourceActive(id: string): boolean {
  const s = sources.find((x) => x.id === id)
  return s?.status === 'activ' && s.verifiedAt !== null
}
