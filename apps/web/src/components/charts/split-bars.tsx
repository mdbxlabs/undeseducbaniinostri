import { useId, useState } from 'react'

export type SplitRow = {
  code: string
  label: string
  description?: string
  /** % din total, text zecimal; null = lipsă */
  share: string | null
  /** valoare de comparație (UE), % din total */
  compare: string | null
  /** rânduri suplimentare afișate la hover/focus */
  details: string[]
  shareText: string
}

/**
 * Bare orizontale subțiri, ancorate la zero, cu valoarea scrisă la capăt.
 * Comparația (UE) e o linie verticală: identitatea vine din formă, nu din culoare.
 */
export function SplitBars({
  rows,
  max,
  compareLabel,
  missingLabel,
}: {
  rows: SplitRow[]
  max: number
  compareLabel: string
  missingLabel: string
}) {
  const [active, setActive] = useState<string | null>(null)
  const tipId = useId()

  return (
    <ul className="mt-6 space-y-1">
      {rows.map((row) => {
        const pct = row.share === null ? 0 : (Number(row.share) / max) * 100
        const cmp = row.compare === null ? null : (Number(row.compare) / max) * 100
        const isActive = active === row.code
        return (
          <li
            key={row.code}
            // biome-ignore lint/a11y/noNoninteractiveTabindex: rândul se poate focaliza ca detaliile să fie accesibile din tastatură
            tabIndex={0}
            aria-describedby={isActive ? `${tipId}-${row.code}` : undefined}
            onMouseEnter={() => setActive(row.code)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(row.code)}
            onBlur={() => setActive(null)}
            className="relative grid grid-cols-1 gap-x-6 gap-y-1 py-2 outline-none focus-visible:bg-paper-deep sm:grid-cols-[minmax(12rem,18rem)_1fr]"
          >
            <div>
              <span className="font-bold">{row.label}</span>
              {row.description ? (
                <span className="block text-sm text-ink-soft">{row.description}</span>
              ) : null}
            </div>
            <div className="flex items-center gap-3">
              <div className="relative h-6 flex-1">
                <div className="absolute inset-y-0 left-0 w-px bg-ink/40" aria-hidden="true" />
                {row.share !== null ? (
                  <div
                    className={`absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-r-[4px] ${
                      isActive ? 'bg-ink' : 'bg-stamp'
                    }`}
                    style={{ width: `${pct}%` }}
                    aria-hidden="true"
                  />
                ) : null}
                {cmp !== null ? (
                  <div
                    className="absolute inset-y-0 w-0.5 bg-ink ring-2 ring-paper"
                    style={{ left: `calc(${cmp}% - 1px)` }}
                    title={compareLabel}
                    aria-hidden="true"
                  />
                ) : null}
              </div>
              <span className="w-24 shrink-0 whitespace-nowrap text-right font-bold tabular-nums">
                {row.share === null ? missingLabel : row.shareText}
              </span>
            </div>
            {isActive ? (
              <div
                id={`${tipId}-${row.code}`}
                role="tooltip"
                className="pointer-events-none absolute right-0 top-full z-10 border border-ink bg-paper px-3 py-2 text-sm shadow-[4px_4px_0_0_var(--color-ink)]"
              >
                {row.details.map((d) => (
                  <span key={d} className="block">
                    {d}
                  </span>
                ))}
              </div>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}
