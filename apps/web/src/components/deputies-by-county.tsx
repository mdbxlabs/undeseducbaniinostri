import { m } from '../paraglide/messages.js'

type Group = {
  id: string
  name: string
  deputies: { id: string; name: string; circumscription: { number: number; name: string } | null }[]
}

/** Deputații pe circumscripții (județe), din lista oficială; minoritățile nu au circumscripție. */
export function byCounty(groups: Group[]) {
  const out = new Map<
    number,
    { name: string; people: { id: string; name: string; group: string }[] }
  >()
  for (const g of groups) {
    for (const d of g.deputies) {
      if (!d.circumscription) continue
      const c = out.get(d.circumscription.number) ?? { name: d.circumscription.name, people: [] }
      c.people.push({ id: d.id, name: d.name, group: g.name })
      out.set(d.circumscription.number, c)
    }
  }
  return [...out.entries()]
    .map(([number, c]) => ({
      number,
      name: c.name,
      people: c.people.sort((a, b) => a.name.localeCompare(b.name, 'ro')),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'ro'))
}

export function DeputiesByCounty({ groups }: { groups: Group[] }) {
  return (
    <section aria-labelledby="j-t" className="mt-14">
      <h2 id="j-t" className="text-xl font-bold">
        {m.cdep_county_title()}
      </h2>
      <p className="mt-1 max-w-prose text-sm text-ink-soft">{m.cdep_county_note()}</p>
      <div className="mt-4 gap-x-8 md:columns-2">
        {byCounty(groups).map((c) => (
          <details key={c.number} className="break-inside-avoid border-b border-rule py-1">
            <summary className="cursor-pointer font-bold">
              {c.name} ({c.people.length})
            </summary>
            <ul className="mt-2 space-y-1 pb-2">
              {c.people.map((d) => (
                <li key={d.id}>
                  {d.name} <span className="text-sm text-ink-soft">· {d.group}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </section>
  )
}
