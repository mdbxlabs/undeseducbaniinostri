import { useLocation } from '@tanstack/react-router'
import { SITE_URL } from '../lib/site'
import { m } from '../paraglide/messages.js'
import { REPO_URL } from './site-footer'

/**
 * „Semnalează o problemă”: deschide un formular de issue pe GitHub, completat cu pagina
 * curentă. Nu trimitem nimic de pe serverul nostru și nu cerem cont pe site.
 */
export function ReportProblem() {
  const { pathname, searchStr } = useLocation()
  const page = `${SITE_URL}${pathname}${searchStr}`
  const href = `${REPO_URL}/issues/new?${new URLSearchParams({
    template: 'eroare-date.yml',
    title: `${m.report_title_prefix()} ${pathname}`,
    pagina: page,
  }).toString()}`
  return (
    <a href={href} rel="noreferrer" target="_blank">
      {m.report_link()}
    </a>
  )
}
