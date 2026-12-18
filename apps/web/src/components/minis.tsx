/**
 * Miniaturi pentru prima pagină și paginile de secțiune: desenate din date reale, într-o
 * singură nuanță (`stamp`). Sunt decorative pentru cititorul de ecran: cifra exactă e
 * mereu scrisă lângă ele.
 */

export function MiniMap({ paths, w, h }: { paths: string[]; w: number; h: number }) {
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" aria-hidden="true">
      {paths.map((d) => (
        <path
          key={d.slice(0, 40)}
          d={d}
          fill="var(--color-stamp)"
          fillOpacity={0.12}
          stroke="var(--color-stamp)"
          strokeWidth={0.7}
        />
      ))}
    </svg>
  )
}

type Pt = { x: number; v: string | number | null }
const W = 220
const H = 110
const PAD = 6

function scale(points: Pt[]) {
  const vals = points.flatMap((p) => (p.v === null ? [] : [Number(p.v)]))
  const xs = points.map((p) => p.x)
  const max = Math.max(...vals, 0)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const sx = (x: number) => PAD + ((x - minX) / Math.max(1, maxX - minX)) * (W - 2 * PAD)
  const sy = (v: number) => H - PAD - (max === 0 ? 0 : (v / max) * (H - 2 * PAD))
  return { sx, sy }
}

export function MiniLine({ points }: { points: Pt[] }) {
  const known = points.filter((p) => p.v !== null)
  if (known.length < 2) return null
  const { sx, sy } = scale(points)
  const d = known
    .map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(Number(p.v)).toFixed(1)}`)
    .join('')
  const last = known.at(-1) as Pt
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="var(--color-rule)" />
      <path
        d={`${d}L${sx(last.x).toFixed(1)},${H - PAD}L${sx(known[0]?.x ?? 0).toFixed(1)},${H - PAD}Z`}
        fill="var(--color-stamp)"
        fillOpacity={0.12}
      />
      <path d={d} fill="none" stroke="var(--color-stamp)" strokeWidth={2} />
      <circle cx={sx(last.x)} cy={sy(Number(last.v))} r={3.5} fill="var(--color-stamp)" />
    </svg>
  )
}

export function MiniBars({ points }: { points: Pt[] }) {
  if (points.length < 2) return null
  const { sx, sy } = scale(points)
  const bw = Math.max(2, (W - 2 * PAD) / points.length - 3)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" aria-hidden="true">
      <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="var(--color-rule)" />
      {points.map((p) =>
        p.v === null ? null : (
          <rect
            key={p.x}
            x={sx(p.x) - bw / 2}
            y={sy(Number(p.v))}
            width={bw}
            height={H - PAD - sy(Number(p.v))}
            fill="var(--color-stamp)"
          />
        ),
      )}
    </svg>
  )
}
