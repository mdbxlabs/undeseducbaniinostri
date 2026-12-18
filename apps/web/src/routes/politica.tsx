import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Figure, SectionHub } from '../components/section-hub'
import { highlightsQuery } from '../lib/highlights'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/politica')({
  loader: ({ context }) => context.queryClient.ensureQueryData(highlightsQuery),
  head: () => ({ meta: [{ title: `${m.navs_politics()} | ${m.site_name()}` }] }),
  component: PoliticsHub,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function PoliticsHub() {
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const laws = hl.laws && (hl.laws.verified || PREVIEW) ? hl.laws : null
  return (
    <SectionHub
      id="politica"
      extra={{
        '/legislativ': laws ? (
          <Figure
            text={m.hub_laws_fig({
              count: new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB').format(laws.laws),
              year: String(laws.year),
            })}
          />
        ) : undefined,
      }}
    />
  )
}
