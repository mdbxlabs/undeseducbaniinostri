/**
 * Flux în trei coloane: de unde vin banii → bugetul → unde se duc. Lățimea benzilor este
 * proporțională cu suma; cifrele se afișează din textul exact primit, nu din geometrie.
 */
export type FlowItem = { label: string; amount: string; value: string }

const W = 360
const H = 520
const GAP = 6
const NODE = 8
const SIDE = 128

function stack(items: FlowItem[], total: number) {
  const usable = H - GAP * (items.length - 1)
  let y = 0
  let mid = (H - usable) / 2
  return items.map((it) => {
    const h = (Number(it.amount) / total) * usable
    const row = { ...it, y, h, mid }
    y += h + GAP
    mid += h
    return row
  })
}

const band = (x0: number, y0: number, x1: number, y1: number, h: number) => {
  const c = (x0 + x1) / 2
  return `M${x0},${y0}C${c},${y0} ${c},${y1} ${x1},${y1}V${y1 + h}C${c},${y1 + h} ${c},${y0 + h} ${x0},${y0 + h}Z`
}

export function Flow({
  sources,
  uses,
  title,
}: {
  sources: FlowItem[]
  uses: FlowItem[]
  title: string
}) {
  const sum = (l: FlowItem[]) => l.reduce((s, i) => s + Number(i.amount), 0)
  const total = Math.max(sum(sources), sum(uses))
  const centre = W / 2 - NODE / 2
  const text = (x: number, y: number, h: number, it: FlowItem, anchor: 'start' | 'end') => (
    <text x={x} y={y + h / 2} textAnchor={anchor} className="fill-ink text-[9px]">
      <tspan x={x} dy="-0.15em">
        {it.label}
      </tspan>
      <tspan x={x} dy="1.15em" className="fill-ink-soft">
        {it.value}
      </tspan>
    </text>
  )
  return (
    <svg viewBox={`0 -8 ${W} ${H + 16}`} className="mt-4 w-full max-w-2xl" role="img">
      <title>{title}</title>
      {stack(sources, total).map((s) => (
        <g key={s.label}>
          <path d={band(SIDE + NODE, s.y, centre, s.mid, s.h)} className="fill-stamp/25" />
          <rect x={SIDE} y={s.y} width={NODE} height={s.h} className="fill-stamp" />
          {text(SIDE - 4, s.y, s.h, s, 'end')}
        </g>
      ))}
      <rect x={centre} y={0} width={NODE} height={H} className="fill-ink" />
      {stack(uses, total).map((u) => (
        <g key={u.label}>
          <path
            d={band(centre + NODE, u.mid, W - SIDE - NODE, u.y, u.h)}
            className="fill-stamp/25"
          />
          <rect x={W - SIDE - NODE} y={u.y} width={NODE} height={u.h} className="fill-stamp" />
          {text(W - SIDE + 4, u.y, u.h, u, 'start')}
        </g>
      ))}
    </svg>
  )
}
