import type { ReactNode } from 'react'

export type Bar = { id: string; label: ReactNode; value: string; size: number; note?: string }

/** Listă de bare orizontale: eticheta și cifra deasupra, bara (violet) dedesubt. */
export function BarList({ rows, max }: { rows: Bar[]; max?: number }) {
  const top = max ?? Math.max(1, ...rows.map((r) => r.size))
  return (
    <ul className="mt-4 max-w-2xl space-y-3">
      {rows.map((r) => (
        <li key={r.id}>
          <p className="flex justify-between gap-3">
            <span>{r.label}</span>
            <span className="font-bold whitespace-nowrap tabular-nums">{r.value}</span>
          </p>
          <div className="mt-1 h-2 border-b border-rule">
            <div className="h-full bg-stamp" style={{ width: `${(r.size / top) * 100}%` }} />
          </div>
          {r.note ? <p className="mt-1 text-sm text-ink-soft">{r.note}</p> : null}
        </li>
      ))}
    </ul>
  )
}
