import { geoMercator, geoPath } from 'd3-geo'
import type { FeatureCollection, GeoJsonProperties, Geometry } from 'geojson'
import { useMemo, useState } from 'react'
import { ReportChart } from '../report-chart'

type Props<P extends GeoJsonProperties> = {
  geo: FeatureCollection<Geometry, P>
  /** cheia zonei (județ, SIRUTA) și numele afișat */
  idOf: (p: P) => string
  nameOf: (p: P) => string
  /** valoare pe zonă (număr pentru culoare) și textul afișat */
  values: Record<string, { value: number; text: string } | undefined>
  selected?: string
  onSelect: (id: string) => void
  ariaLabel: string
  missingLabel: string
  legendLabel: string
}

// Secvențial, o singură nuanță (violetul ștampilei), de la deschis la închis.
// Prima treaptă e destul de închisă ca să nu se confunde cu hârtia (o zonă cu valoare
// mică trebuie să arate diferit de una fără date).
const STEPS = ['#d6cbee', '#b39fdd', '#8e72c6', '#6847a6', '#46297f']
const W = 640
const H = 440

export function ChoroplethMap<P extends GeoJsonProperties>({
  geo,
  idOf,
  nameOf,
  values,
  selected,
  onSelect,
  ariaLabel,
  missingLabel,
  legendLabel,
}: Props<P>) {
  const [hover, setHover] = useState<string | null>(null)
  const { paths, breaks } = useMemo(() => {
    const projection = geoMercator().fitSize([W, H], geo)
    const path = geoPath(projection)
    const nums = Object.values(values)
      .map((v) => v?.value)
      .filter((v): v is number => v !== undefined)
      .sort((a, b) => a - b)
    // praguri pe cvintile: fiecare culoare are cam același număr de județe
    const q = (p: number) => nums[Math.min(nums.length - 1, Math.floor(p * nums.length))] ?? 0
    return {
      paths: geo.features.map((f) => ({
        id: idOf(f.properties),
        name: nameOf(f.properties),
        d: path(f) ?? '',
      })),
      breaks: [q(0.2), q(0.4), q(0.6), q(0.8)],
    }
  }, [geo, values, idOf, nameOf])

  const color = (v: number | undefined) => {
    if (v === undefined) return 'url(#fara-date)'
    const i = breaks.findIndex((b) => v < b)
    return STEPS[i === -1 ? STEPS.length - 1 : i]
  }
  const active = hover ?? selected
  const activeValue = active ? values[active] : undefined
  const activeName = active ? (paths.find((p) => p.id === active)?.name ?? active) : null

  return (
    <figure className="mt-6">
      {/* biome-ignore lint/a11y/useSemanticElements: un SVG nu poate fi <fieldset>; rolul grupează județele interactive */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full max-w-3xl"
        role="group"
        aria-label={ariaLabel}
      >
        <defs>
          <pattern
            id="fara-date"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="var(--color-paper-deep)" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-rule)" strokeWidth="2" />
          </pattern>
        </defs>
        {paths.map((p) => {
          const v = values[p.id]
          return (
            // biome-ignore lint/a11y/useSemanticElements: zona hărții acționează ca un buton; alternativa accesibilă este tabelul de sub hartă
            <path
              key={p.id}
              d={p.d}
              fill={color(v?.value)}
              stroke={p.id === selected ? 'var(--color-ink)' : 'var(--color-ink-soft)'}
              strokeWidth={p.id === selected ? 2.5 : paths.length > 60 ? 0.4 : 0.6}
              className="cursor-pointer outline-none focus-visible:stroke-ink"
              role="button"
              tabIndex={0}
              aria-label={`${p.name}: ${v ? v.text : missingLabel}`}
              onMouseEnter={() => setHover(p.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={() => setHover(p.id)}
              onBlur={() => setHover(null)}
              onClick={() => onSelect(p.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelect(p.id)
                }
              }}
            />
          )
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-4 text-sm">
        <span className="min-h-6" aria-live="polite">
          {active ? (
            <>
              <span className="font-bold">{activeName}</span>:{' '}
              {activeValue ? activeValue.text : missingLabel}
            </>
          ) : null}
        </span>
        <span className="flex items-center gap-2" aria-hidden="true">
          <span className="text-ink-soft">{legendLabel}</span>
          {STEPS.map((c) => (
            <span key={c} className="inline-block h-3 w-6" style={{ background: c }} />
          ))}
        </span>
      </figcaption>
      <ReportChart label={ariaLabel} />
    </figure>
  )
}
