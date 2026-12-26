import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Figure, SectionHub } from '../components/section-hub'
import { highlightsQuery } from '../lib/highlights'
import { hubFiguresQuery } from '../lib/hub-figures'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/control')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(highlightsQuery),
      context.queryClient.ensureQueryData(hubFiguresQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.navs_control()} | ${m.site_name()}` }] }),
  component: ControlHub,
})

function ControlHub() {
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const { data: figs } = useSuspenseQuery(hubFiguresQuery)
  const num = (n: number) => new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB').format(n)
  const proc = hl.procurement && (hl.procurement.verified || PREVIEW) ? hl.procurement : null
  return (
    <SectionHub
      id="control"
      extra={{
        '/contracte':
          figs.contracts && (figs.contracts.verified || PREVIEW) ? (
            <Figure text={m.hub_contracts_fig({ count: num(figs.contracts.count) })} />
          ) : undefined,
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
