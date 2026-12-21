import { Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import type { NavPage } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'

/**
 * Paginile unei secțiuni, ca întrebări la care răspund: întrebarea mare, apoi ce găsești și
 * numele paginii. Opțional, o cifră sau o miniatură pentru fiecare pagină.
 */
export function QuestionList({
  pages,
  extra,
}: {
  pages: readonly NavPage[]
  extra?: Partial<Record<string, ReactNode>>
}) {
  return (
    <ol className="mt-8 list-none border-t-2 border-ink p-0">
      {pages.map((p) => (
        <li key={p.href} className="border-b border-rule">
          <Link
            to={p.href as never}
            className="group grid gap-x-10 gap-y-2 py-6 no-underline md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
            aria-label={m.hub_open({ page: p.label() })}
          >
            <div>
              <p className="text-2xl font-extrabold leading-tight [font-stretch:88%] group-hover:underline">
                {(p.question ?? p.label)()}
              </p>
              {p.note ? <p className="mt-2 max-w-prose text-ink-soft">{p.note()}</p> : null}
            </div>
            <div className="flex flex-col justify-between gap-3 md:items-end md:text-right">
              {extra?.[p.href] ?? <span />}
              <span className="text-sm font-bold text-stamp">
                {p.label()} <span aria-hidden="true">›</span>
              </span>
            </div>
          </Link>
        </li>
      ))}
    </ol>
  )
}
