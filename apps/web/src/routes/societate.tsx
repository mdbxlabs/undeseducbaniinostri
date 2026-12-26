import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { QuestionList } from '../components/question-list'
import { Figure } from '../components/section-hub'
import {
  headline,
  PreviewBanner,
  Shell,
  themePath,
  Unverified,
  valueFormatter,
} from '../components/theme-page'
import { formatDecimal } from '../lib/decimal'
import { hubFiguresQuery } from '../lib/hub-figures'
import { THEMES, themeHeadsQuery } from '../lib/indicators'
import { PREVIEW } from '../lib/preview'
import { isOverview, NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/societate')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(themeHeadsQuery),
      context.queryClient.ensureQueryData(hubFiguresQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.soc_title()} | ${m.site_name()}` }] }),
  component: SocietyPage,
})

function SocietyPage() {
  const { data } = useSuspenseQuery(themeHeadsQuery)
  const { data: figs } = useSuspenseQuery(hubFiguresQuery)
  const locale = getLocale()
  const bread = figs.bread && (figs.bread.verified || PREVIEW) ? figs.bread : null
  if (!data.verified && !PREVIEW) return <Unverified heading={m.soc_title()} lede={m.soc_lede()} />
  return (
    <Shell heading={m.soc_title()} lede={m.soc_lede()}>
      <PreviewBanner verified={data.verified} />
      <QuestionList
        pages={(NAV.find((x) => x.id === 'societate')?.pages ?? []).filter((p) => !isOverview(p))}
        extra={{
          '/paine': bread ? (
            <Figure
              text={m.hub_bread_fig({
                value: `${Number(bread.change) > 0 ? '+' : ''}${formatDecimal(bread.change, 0, locale)}`,
                year: bread.year,
              })}
            />
          ) : undefined,
          ...Object.fromEntries(
            THEMES.flatMap((t) => {
              const first = data.indicators.find((i) => i.theme === t)
              const h = first ? headline(first, valueFormatter(first, locale)) : null
              return h
                ? [
                    [
                      themePath[t],
                      <span key={t} className="font-bold">
                        {h}
                      </span>,
                    ],
                  ]
                : []
            }),
          ),
        }}
      />
    </Shell>
  )
}
