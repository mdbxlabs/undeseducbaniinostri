/**
 * Partidele, așa cum apar în fișele Senatului lângă numele inițiatorilor
 * („Popescu Ion - senator PNL”). Eticheta e cea de la data inițiativei: nu unim
 * partide redenumite și nu confundăm „USR” cu „USR (minorități)”.
 */
const PARTY_RE = /-\s*(?:senator|deputat)\s+([^;]+)/g

export function partiesOf(initiators: string): string[] {
  return [...new Set([...initiators.matchAll(PARTY_RE)].map((m) => (m[1] as string).trim()))]
}
