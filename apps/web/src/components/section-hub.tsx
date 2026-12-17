import type { ReactNode } from 'react'
import { isOverview, NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { QuestionList } from './question-list'
import { Shell } from './theme-page'

/** Cifra de lângă o pagină din hub: o miniatură și/sau un rând cu valoarea. */
export function Figure({ visual, text }: { visual?: ReactNode; text?: string }) {
  return (
    <span className="grid w-full max-w-[14rem] gap-2 md:justify-items-end">
      {visual ? <span className="block w-full">{visual}</span> : null}
      {text ? <span className="font-bold tabular-nums text-ink">{text}</span> : null}
    </span>
  )
}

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
