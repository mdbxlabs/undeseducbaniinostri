import { Collapsible } from '@base-ui/react/collapsible'
import { Link, useLocation } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { currentPage, isOverview, NAV, sectionOf } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { AssistantSheet } from './assistant-sheet'
import { SiteSearch } from './site-search'

// Căile vin din configurația de navigare, nu din tipurile rutelor.
const to = (href: string) => href as never

const topLink = 'no-underline hover:underline underline-offset-4'

export function SiteHeader() {
  const { pathname } = useLocation()
  const section = sectionOf(pathname)
  const page = section ? currentPage(pathname, section) : undefined
  // Ban are propriul buton în antet; nu apare și ca secțiune în meniu.
  const [menuOpen, setMenuOpen] = useState(false)
  // Meniul de pe telefon se închide după ce ai ales o pagină.
  // biome-ignore lint/correctness/useExhaustiveDependencies: se închide la fiecare schimbare de cale
  useEffect(() => {
    setMenuOpen(false)
  }, [pathname])
  // „/” duce direct în căsuța de căutare, ca pe multe site-uri de documentare.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
      const el = document.querySelector<HTMLInputElement>('[data-site-search]')
      if (el) {
        e.preventDefault()
        el.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const sections = NAV.filter((s) => s.id !== 'ban')

  return (
    <header className="border-b border-ink/15">
      <div className="flex h-1" aria-hidden="true">
        <span className="flex-1 bg-ro-blue" />
        <span className="flex-1 bg-ro-yellow" />
        <span className="flex-1 bg-ro-red" />
      </div>
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-3 px-5 py-4 sm:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 font-display text-lg font-extrabold no-underline [font-stretch:80%]"
        >
          <img src="/favicon.svg" alt="" width={26} height={26} className="-rotate-6" />
          {m.site_name()}
        </Link>
        <nav
          aria-label={m.nav_label()}
          className="hidden flex-wrap items-baseline gap-x-6 gap-y-2 text-base lg:flex"
        >
          {sections.map((s) => (
            <Link
              key={s.id}
              to={to(s.href)}
              aria-current={section?.id === s.id ? 'true' : undefined}
              className={`${topLink} ${section?.id === s.id ? 'font-bold underline' : ''}`}
            >
              {s.label()}
            </Link>
          ))}
        </nav>
        {/* Pe telefon: meniul se deschide la cerere; secțiunile își arată paginile. */}
        <Collapsible.Root open={menuOpen} onOpenChange={setMenuOpen} className="w-full lg:hidden">
          <Collapsible.Trigger className="min-h-11 text-base font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink">
            {menuOpen ? m.nav_close() : m.nav_open()}
          </Collapsible.Trigger>
          <Collapsible.Panel>
            <nav aria-label={m.nav_label()} className="mt-3 grid gap-5 text-lg">
              {sections.map((s) => (
                <div key={s.id}>
                  <p className="font-bold">
                    <Link to={to(s.href)} className="no-underline">
                      {s.label()}
                    </Link>
                  </p>
                  <ul className="mt-1 grid list-none gap-1 p-0 pl-4 text-base">
                    {s.pages
                      .filter((p) => !isOverview(p))
                      .map((p) => (
                        <li key={p.href}>
                          <Link
                            to={to(p.href)}
                            aria-current={pathname === p.href ? 'page' : undefined}
                            className="no-underline"
                          >
                            {p.label()}
                          </Link>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </nav>
          </Collapsible.Panel>
        </Collapsible.Root>
      </div>
      <div className="mx-auto max-w-6xl px-5 pb-4 sm:px-8">
        <div className="flex flex-wrap items-end gap-4">
          {pathname === '/' ? null : (
            <div className="w-full max-w-md">
              <SiteSearch />
            </div>
          )}
          <AssistantSheet />
        </div>
      </div>
      {section && pathname !== section.href ? (
        <p className="mx-auto max-w-6xl px-5 pb-3 text-sm sm:px-8 lg:hidden">
          <Link to={to(section.href)}>‹ {section.label()}</Link>
        </p>
      ) : null}
      {section && section.pages.length > 1 ? (
        <nav
          aria-label={m.navs_in_section({ section: section.label() })}
          className="hidden border-t border-ink/15 lg:block"
        >
          <ul className="mx-auto flex max-w-6xl list-none flex-wrap items-baseline gap-x-6 gap-y-1 px-8 py-2 text-sm">
            <li className="font-bold text-ink-soft">{section.label()}</li>
            {section.pages.map((p) => (
              <li key={p.href}>
                <Link
                  to={to(p.href)}
                  aria-current={page?.href === p.href ? 'page' : undefined}
                  className={`${topLink} ${page?.href === p.href ? 'font-bold underline' : ''}`}
                >
                  {p.label()}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}
    </header>
  )
}
