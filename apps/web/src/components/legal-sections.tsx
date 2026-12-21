import type { ReactNode } from 'react'

export type LegalSection = {
  id: string
  title: () => string
  body: () => string
  extra?: ReactNode
}

/** Secțiuni de text juridic sau editorial, fiecare cu titlu și paragraf; `extra` adaugă conținut dinamic dedesubt. */
export function LegalSections({
  items,
  level = 2,
}: {
  items: readonly LegalSection[]
  /** Nivelul titlurilor: 3 când secțiunile stau sub un titlu de nivel 2. */
  level?: 2 | 3
}) {
  const Heading = level === 3 ? 'h3' : 'h2'
  return (
    <div className="mt-10 grid max-w-prose gap-8">
      {items.map((s) => (
        <section key={s.id} aria-labelledby={s.id}>
          <Heading id={s.id} className="text-xl font-bold">
            {s.title()}
          </Heading>
          <p className="mt-2 text-ink-soft">{s.body()}</p>
          {s.extra}
        </section>
      ))}
    </div>
  )
}
