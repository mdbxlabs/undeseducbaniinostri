/** CSV (RFC 4180): ghilimele dublate, câmpurile cu virgulă, ghilimele sau rând nou între ghilimele. */
export function toCsv(columns: string[], rows: Record<string, string | number | null>[]): string {
  const cell = (v: string | number | null | undefined) => {
    if (v === null || v === undefined) return ''
    const t = String(v)
    return /[",\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t
  }
  const lines = [columns.map(cell).join(',')]
  for (const r of rows) lines.push(columns.map((c) => cell(r[c])).join(','))
  return `${lines.join('\r\n')}\r\n`
}
