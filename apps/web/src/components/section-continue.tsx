import { Link, useLocation } from '@tanstack/react-router'
import { currentPage, isOverview, NAV, sectionOf } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'

const to = (href: string) => href as never

/** Încheierea paginii: celelalte pagini din secțiune și celelalte secțiuni, ca să nu rămâi într-un capăt de drum. */
export function SectionContinue() {
  const { pathname } = useLocation()
  const section = sectionOf(pathname)
  if (!section || pathname === '/asistent') return null
  const page = currentPage(pathname, section)
  const siblings = section.pages.filter((p) => p.href !== page?.href && !isOverview(p))
  const others = NAV.filter((s) => s.id !== section.id && s.id !== 'ban')
  return (
    <nav
      aria-label={m.continue_label({ section: section.label() })}
      className="mx-auto mt-20 max-w-6xl border-t-2 border-ink px-5 pt-6 sm:px-8 print:hidden"
    >
      {siblings.length ? (
        <>
          <h2 className="text-lg font-bold">{m.continue_in({ section: section.label() })}</h2>
          <ul className="mt-3 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
            {siblings.map((p) => (
              <li key={p.href}>
                <Link to={to(p.href)}>{p.label()}</Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <h2 className="mt-6 text-lg font-bold">{m.continue_other()}</h2>
      <ul className="mt-3 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
        {others.map((s) => (
          <li key={s.id}>
            <Link to={to(s.href)}>{s.label()}</Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
