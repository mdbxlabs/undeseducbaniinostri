import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Figure, SectionHub } from '../components/section-hub'
import { longDate } from '../lib/dates'
import { highlightsQuery } from '../lib/highlights'
import { hubFiguresQuery } from '../lib/hub-figures'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/politica')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(highlightsQuery),
      context.queryClient.ensureQueryData(hubFiguresQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.navs_politics()} | ${m.site_name()}` }] }),
  component: PoliticsHub,
})

function PoliticsHub() {
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const { data: figs } = useSuspenseQuery(hubFiguresQuery)
  const num = (n: number) => new Intl.NumberFormat(locale === 'ro' ? 'ro-RO' : 'en-GB').format(n)
  const laws = hl.laws && (hl.laws.verified || PREVIEW) ? hl.laws : null
  return (
    <SectionHub
      id="politica"
      extra={{
        '/camera':
          figs.deputies && (figs.deputies.verified || PREVIEW) ? (
            <Figure text={m.hub_deputies_fig({ count: num(figs.deputies.count) })} />
          ) : undefined,
        '/voturi':
          figs.votes && (figs.votes.verified || PREVIEW) ? (
            <Figure
              text={m.hub_votes_fig({
                count: num(figs.votes.count),
                date: longDate(figs.votes.last),
              })}
            />
          ) : undefined,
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
