/**
 * Identitatea titularului, din variabile de build. Nu se inventează: lipsa unei valori se vede pe
 * pagini ca „document în pregătire”, iar `pnpm lansare` refuză lansarea publică până la completare.
 */
const v = (x: unknown): string | null => (typeof x === 'string' && x.trim() ? x.trim() : null)

export const IDENTITATE = {
  titular: v(import.meta.env.VITE_TITULAR_NUME),
  forma: v(import.meta.env.VITE_TITULAR_FORMA),
  adresa: v(import.meta.env.VITE_TITULAR_ADRESA),
  contact: v(import.meta.env.VITE_CONTACT_EMAIL),
  responsabilEditorial: v(import.meta.env.VITE_RESPONSABIL_EDITORIAL),
}

// Adresa poștală este facultativă: contactul public este adresa de e-mail.
const { adresa: _adresa, ...obligatorii } = IDENTITATE
export const identitateCompleta = Object.values(obligatorii).every((x) => x !== null)
