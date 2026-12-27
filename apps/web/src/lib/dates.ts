/** Date și perioade scrise ca pentru cititor, nu în format ISO. */

const format = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('ro-RO', { timeZone: 'UTC', ...options }).format(
    new Date(`${iso}T12:00:00Z`),
  )

/** „2026-12-18” (sau un moment ISO) → „18 decembrie 2026”; altceva rămâne cum e. */
export function longDate(iso: string): string {
  const day = iso.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? format(day, { day: 'numeric', month: 'long', year: 'numeric' })
    : iso
}

/** „2026-Q3” → „trimestrul 3 din 2026”, „2026-11” → „noiembrie 2026”. */
export function longPeriod(p: string): string {
  const q = /^(\d{4})-Q(\d)$/.exec(p)
  if (q) return `trimestrul ${q[2]} din ${q[1]}`
  return /^\d{4}-\d{2}$/.test(p) ? format(`${p}-01`, { month: 'long', year: 'numeric' }) : p
}
