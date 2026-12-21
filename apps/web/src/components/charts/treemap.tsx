import { hierarchy, treemap, treemapSquarify } from 'd3-hierarchy'
import { ReportChart } from '../report-chart'

export type TreemapItem = { id: string; label: string; value: number; text: string }

const W = 100
const H = 60

/**
 * Hartă arborescentă (treemap): suprafața fiecărei casete e proporțională cu valoarea.
 * Un singur ton (stamp), mai închis pentru părțile mai mari; textul rămâne în cerneală
 * sau hârtie după contrast. Casetele sunt elemente de listă reale, deci se citesc cu
 * cititorul de ecran; cifrele exacte rămân în tabelul paginii.
 */
export function Treemap({ items, ariaLabel }: { items: TreemapItem[]; ariaLabel: string }) {
  const positive = items.filter((i) => i.value > 0)
  if (positive.length === 0) return null
  const root = hierarchy<{ children?: TreemapItem[] } & Partial<TreemapItem>>({
    children: positive,
  })
    .sum((d) => d.value ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  treemap<typeof root.data>().size([W, H]).paddingInner(0.4).tile(treemapSquarify)(root)
  const max = Math.max(...positive.map((i) => i.value))
  return (
    <>
      <ul
        aria-label={ariaLabel}
        className="relative mt-6 aspect-[4/5] w-full list-none p-0 sm:aspect-[100/60]"
      >
        {(root.leaves() as unknown as TreemapLeaf[]).map((leaf) => {
          const d = leaf.data as TreemapItem
          const strength = 18 + Math.round((d.value / max) * 62)
          const dark = strength > 62
          return (
            <li
              key={d.id}
              className="absolute overflow-hidden p-2 text-sm leading-tight"
              style={{
                left: `${(leaf.x0 / W) * 100}%`,
                top: `${(leaf.y0 / H) * 100}%`,
                width: `${((leaf.x1 - leaf.x0) / W) * 100}%`,
                height: `${((leaf.y1 - leaf.y0) / H) * 100}%`,
                background: `color-mix(in oklab, var(--color-stamp) ${strength}%, var(--color-paper))`,
                color: dark ? 'var(--color-paper)' : 'var(--color-ink)',
              }}
            >
              <span className="block font-bold">{d.label}</span>
              <span className="block">{d.text}</span>
            </li>
          )
        })}
      </ul>
      <ReportChart label={ariaLabel} />
    </>
  )
}

type TreemapLeaf = { x0: number; y0: number; x1: number; y1: number; data: unknown }
