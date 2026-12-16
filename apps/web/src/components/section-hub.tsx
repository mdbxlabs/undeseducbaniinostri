import type { ReactNode } from 'react'
import { isOverview, NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { QuestionList } from './question-list'
import { Shell } from './theme-page'

/** Pagina de prezentare a unei secțiuni: întrebările la care răspund paginile ei. */
export function SectionHub({
  id,
  extra,
  children,
}: {
  id: string
  extra?: Partial<Record<string, ReactNode>>
  children?: ReactNode
}) {
  const s = NAV.find((x) => x.id === id)
  if (!s) return null
  return (
    <Shell heading={s.label()} lede={s.lede?.() ?? ''}>
      {children}
      <h2 className="sr-only">{m.hub_pages()}</h2>
      <QuestionList pages={s.pages.filter((p) => !isOverview(p))} extra={extra} />
    </Shell>
  )
}
