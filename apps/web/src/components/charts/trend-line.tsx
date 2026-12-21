import { useMemo, useRef, useState } from 'react'
import { ReportChart } from '../report-chart'

export type Series = {
  id: string
  label: string
  /** puncte (x, valoare text) — valorile lipsă întrerup linia */
  points: { x: number; value: string | null }[]
  style: 'primary' | 'compare'
  /** model de linie pentru serii de comparație (identitate fără culoare) */
  dash?: string
}

const W = 720
const H = 280
const PAD = { top: 16, right: 120, bottom: 28, left: 40 }

/** Grafic liniar cu reticul și etichete la capătul fiecărei linii. Valorile sunt procente. */
export function TrendLine({
  series,
  format,
  ariaLabel,
  xTicks,
  xFormat = String,
  yStep = 5,
  hoverTitle = String,
  includeZero = false,
}: {
  series: Series[]
  format: (v: string) => string
  ariaLabel: string
  /** valorile x etichetate pe axă; implicit, multiplii lui 5 */
  xTicks?: number[]
  xFormat?: (x: number) => string
  yStep?: number
  hoverTitle?: (x: number) => string
  /** axa include zero (pentru solduri pozitive/negative) */
  includeZero?: boolean
}) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [hoverYear, setHoverYear] = useState<number | null>(null)

  const { years, yMin, yMax } = useMemo(() => {
    const ys = new Set<number>()
    let lo = Number.POSITIVE_INFINITY
    let hi = Number.NEGATIVE_INFINITY
    for (const s of series)
      for (const p of s.points) {
        ys.add(p.x)
        if (p.value !== null) {
          lo = Math.min(lo, Number(p.value))
          hi = Math.max(hi, Number(p.value))
        }
      }
    const pad = (hi - lo) * 0.15 || 1
    return {
      years: [...ys].sort((a, b) => a - b),
      yMin: Math.min(
        includeZero ? 0 : Number.POSITIVE_INFINITY,
        Math.floor((lo - pad) / yStep) * yStep,
      ),
      yMax: Math.max(
        includeZero ? 0 : Number.NEGATIVE_INFINITY,
        Math.ceil((hi + pad) / yStep) * yStep,
      ),
    }
  }, [series, yStep, includeZero])

  const first = years[0] ?? 0
  const last = years[years.length - 1] ?? 1
  const x = (year: number) =>
    PAD.left + ((year - first) / Math.max(1, last - first)) * (W - PAD.left - PAD.right)
  const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD.top - PAD.bottom)

  const ticks = []
  for (let t = yMin; t <= yMax; t += yStep) ticks.push(t)
  const yearTicks = xTicks ?? years.filter((yr) => yr % 5 === 0)

  function path(points: Series['points']) {
    let d = ''
    let pen = false
    for (const p of points) {
      if (p.value === null) {
        pen = false
        continue
      }
      d += `${pen ? 'L' : 'M'}${x(p.x).toFixed(1)},${y(Number(p.value)).toFixed(1)}`
      pen = true
    }
    return d
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg) return
    const rect = svg.getBoundingClientRect()
    const px = ((e.clientX - rect.left) / rect.width) * W
    let best = first
    for (const yr of years) if (Math.abs(x(yr) - px) < Math.abs(x(best) - px)) best = yr
    setHoverYear(best)
  }

  // Etichetele de la capăt se depărtează dacă s-ar suprapune.
  const ends = series
    .map((s) => {
      const lastPoint = [...s.points].reverse().find((p) => p.value !== null)
      return lastPoint ? { s, p: lastPoint, ly: y(Number(lastPoint.value)) } : null
    })
    .filter((e) => e !== null)
    .sort((a, b) => a.ly - b.ly)
  for (let i = 1; i < ends.length; i++) {
    const prev = ends[i - 1]
    const cur = ends[i]
    if (prev && cur && cur.ly - prev.ly < 18) cur.ly = prev.ly + 18
  }

  return (
    <figure className="mt-6">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none select-none"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerLeave={() => setHoverYear(null)}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(t)}
              y2={y(t)}
              stroke={t === 0 ? 'var(--color-ink)' : 'var(--color-rule)'}
              strokeOpacity={t === 0 ? 0.6 : 1}
            />
            <text
              x={PAD.left - 8}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-ink-soft text-[11px]"
            >
              {t}
            </text>
          </g>
        ))}
        {yearTicks.map((yr) => (
          <text
            key={yr}
            x={x(yr)}
            y={H - 8}
            textAnchor="middle"
            className="fill-ink-soft text-[11px]"
          >
            {xFormat(yr)}
          </text>
        ))}
        {series.map((s) => (
          <path
            key={s.id}
            d={path(s.points)}
            fill="none"
            stroke={s.style === 'primary' ? 'var(--color-stamp)' : 'var(--color-ink)'}
            strokeWidth={2}
            strokeDasharray={s.style === 'compare' ? (s.dash ?? '5 4') : undefined}
            strokeLinejoin="round"
          />
        ))}
        {ends.map(({ s, p, ly }) => (
          <text key={s.id} x={x(p.x) + 8} y={ly + 4} className="fill-ink text-[12px] font-bold">
            {s.label ? `${s.label} ` : ''}
            {p.value === null ? '' : format(p.value)}
          </text>
        ))}
        {hoverYear !== null ? (
          <g>
            <line
              x1={x(hoverYear)}
              x2={x(hoverYear)}
              y1={PAD.top}
              y2={H - PAD.bottom}
              stroke="var(--color-ink)"
              strokeOpacity={0.5}
            />
            {series.map((s) => {
              const v = s.points.find((p) => p.x === hoverYear)?.value
              return v ? (
                <circle
                  key={s.id}
                  cx={x(hoverYear)}
                  cy={y(Number(v))}
                  r={4.5}
                  fill={s.style === 'primary' ? 'var(--color-stamp)' : 'var(--color-ink)'}
                  stroke="var(--color-paper)"
                  strokeWidth={2}
                />
              ) : null
            })}
          </g>
        ) : null}
      </svg>
      <figcaption className="min-h-6 text-sm" aria-live="polite">
        {hoverYear !== null ? (
          <>
            <span className="font-bold">{hoverTitle(hoverYear)}</span>
            {series.map((s) => {
              const v = s.points.find((p) => p.x === hoverYear)?.value
              return (
                <span key={s.id} className="ml-4">
                  {s.label ? `${s.label}: ` : ''}
                  {v ? format(v) : '–'}
                </span>
              )
            })}
          </>
        ) : null}
      </figcaption>
      <ReportChart
        label={ariaLabel}
        values={series.flatMap((s) => {
          const last = [...s.points].reverse().find((p) => p.value !== null)
          return last?.value ? [`${s.label}: ${format(last.value)} (${xFormat(last.x)})`] : []
        })}
      />
    </figure>
  )
}
