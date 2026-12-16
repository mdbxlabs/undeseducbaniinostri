import { type Band, band } from '../lib/peers'
import { m } from '../paraglide/messages.js'

export type RadarAxis = { id: string; label: string; index: string }

const SIZE = 360
const C = SIZE / 2
const R = 120

/**
 * Radar „mediana = 100”: fiecare axă e o măsură, cercul punctat e mediana localităților
 * similare. Forma arată unde localitatea se depărtează de mediană, nu dacă e bine sau rău.
 * Echivalentul accesibil e lista „Distanța față de mediană” de sub grafic.
 */
export const RADAR_CAP = 400

export function PeerRadar({ axes, name }: { axes: RadarAxis[]; name: string }) {
  if (axes.length < 3) return null
  const max = Math.max(200, ...axes.map((a) => Math.ceil(Number(a.index) / 50) * 50))
  const cap = Math.min(max, RADAR_CAP) // valorile extreme se taie la margine și se notează
  const r = (v: number) => (Math.min(v, cap) / cap) * R
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / axes.length
  const pt = (i: number, v: number) => [
    C + r(v) * Math.cos(angle(i)),
    C + r(v) * Math.sin(angle(i)),
  ]
  const poly = axes.map((a, i) => pt(i, Number(a.index)).join(',')).join(' ')
  const median = axes.map((_, i) => pt(i, 100).join(',')).join(' ')
  const rings = [cap / 2, cap].filter((x) => x !== 100)
  return (
    <svg
      viewBox={`-120 -10 ${SIZE + 240} ${SIZE + 20}`}
      className="mx-auto block w-full max-w-md"
      role="img"
      aria-label={m.radar_aria({ name })}
    >
      {rings.map((v) => (
        <polygon
          key={v}
          points={axes.map((_, i) => pt(i, v).join(',')).join(' ')}
          fill="none"
          stroke="var(--color-rule)"
        />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pt(i, cap)
        const [lx, ly] = [C + (R + 18) * Math.cos(angle(i)), C + (R + 18) * Math.sin(angle(i))]
        const anchor = Math.abs(lx - C) < 8 ? 'middle' : lx > C ? 'start' : 'end'
        return (
          <g key={a.id}>
            <line x1={C} y1={C} x2={x} y2={y} stroke="var(--color-rule)" />
            <text
              x={lx}
              y={ly}
              textAnchor={anchor}
              dominantBaseline="middle"
              className="fill-ink text-[11px]"
            >
              {a.label}
            </text>
          </g>
        )
      })}
      <polygon points={median} fill="none" stroke="var(--color-ink)" strokeDasharray="4 3" />
      <polygon
        points={poly}
        fill="var(--color-stamp)"
        fillOpacity={0.18}
        stroke="var(--color-stamp)"
        strokeWidth={2}
      />
      {axes.map((a, i) => {
        const [x, y] = pt(i, Number(a.index))
        return <circle key={a.id} cx={x} cy={y} r={3.5} fill="var(--color-stamp)" />
      })}
    </svg>
  )
}

export const bandLabel: Record<Band, () => string> = {
  'mult-mai-mic': m.radar_band_much_lower,
  'mai-mic': m.radar_band_lower,
  'in-linie': m.radar_band_in_line,
  'mai-mare': m.radar_band_higher,
  'mult-mai-mare': m.radar_band_much_higher,
}
export { band }
