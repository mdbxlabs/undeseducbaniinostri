import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Figure, SectionHub } from '../components/section-hub'
import { highlightsQuery } from '../lib/highlights'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/control')({
  loader: ({ context }) => context.queryClient.ensureQueryData(highlightsQuery),
  head: () => ({ meta: [{ title: `${m.navs_control()} | ${m.site_name()}` }] }),
  component: ControlHub,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function ControlHub() {
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const proc = hl.procurement && (hl.procurement.verified || PREVIEW) ? hl.procurement : null
  return (
    <SectionHub
      id="control"
      extra={{
        '/achizitii': proc ? (
          <Figure
            text={m.hub_proc_fig({
              count: new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB').format(
                proc.notices,
              ),
              year: String(proc.year),
            })}
          />
        ) : undefined,
      }}
    />
  )
}
