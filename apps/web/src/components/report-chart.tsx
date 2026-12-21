import { useLocation } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import { SITE_URL } from '../lib/site'
import { m } from '../paraglide/messages.js'
import { REPO_URL } from './site-footer'

/** Cât text încape într-o adresă de formular fără să fie tăiat de browser sau de GitHub. */
const MAX_VALUES = 1200

/**
 * „Semnalează o greșeală în acest grafic”: formularul de problemă se deschide cu pagina,
 * secțiunea (ancora), titlul graficului și valorile afișate, ca să știm exact ce e greșit.
 */
export function ReportChart({
  label,
  values,
  kind = 'grafic',
}: {
  label: string
  values?: string[]
  kind?: 'grafic' | 'tabel'
}) {
  const { pathname, searchStr } = useLocation()
  const ref = useRef<HTMLAnchorElement>(null)
  const [anchor, setAnchor] = useState('')
  useEffect(() => {
    const id = ref.current?.closest('section[aria-labelledby]')?.getAttribute('aria-labelledby')
    if (id) setAnchor(`#${id}`)
  }, [])
  const params: Record<string, string> = {
    template: 'eroare-date.yml',
    title: `${m.report_title_prefix()} ${pathname}: ${label}`,
    pagina: `${SITE_URL}${pathname}${searchStr}${anchor}`,
    element: label,
  }
  if (values?.length) params.valori = values.join('\n').slice(0, MAX_VALUES)
  return (
    <p className="mt-2 text-right text-xs" data-print-hide>
      <a
        ref={ref}
        href={`${REPO_URL}/issues/new?${new URLSearchParams(params).toString()}`}
        rel="noreferrer"
        target="_blank"
        className="text-ink-soft"
      >
        {kind === 'tabel' ? m.report_table() : m.report_chart()}
      </a>
    </p>
  )
}
