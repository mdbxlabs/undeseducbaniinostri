import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { MiniBars, MiniLine, MiniMap } from '../components/minis'
import { Figure, SectionHub } from '../components/section-hub'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { highlightsQuery } from '../lib/highlights'
import { homeMinisQuery } from '../lib/home'
import { hubFiguresQuery } from '../lib/hub-figures'
import { PREVIEW } from '../lib/preview'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/bani')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(homeMinisQuery),
      context.queryClient.ensureQueryData(highlightsQuery),
      context.queryClient.ensureQueryData(hubFiguresQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.navs_money()} | ${m.site_name()}` }] }),
  component: MoneyHub,
})

function MoneyHub() {
  const { data: mini } = useSuspenseQuery(homeMinisQuery)
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const { data: figs } = useSuspenseQuery(hubFiguresQuery)
  const debtOk = mini.debt.verified || PREVIEW
  const roads = mini.roads && (mini.roads.verified || PREVIEW) ? mini.roads : null
  const deficit = hl.deficit && (hl.deficit.verified || PREVIEW) ? hl.deficit : null
  const month = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  return (
    <SectionHub
      id="bani"
      extra={{
        '/autostrazi':
          figs.motorways && (figs.motorways.verified || PREVIEW) ? (
            <Figure
              text={m.hub_motorway_fig({
                value: formatDecimal(figs.motorways.km, 0, locale),
                year: figs.motorways.year,
              })}
            />
          ) : undefined,
        '/executie': deficit ? (
          <Figure
            text={m.hub_deficit_fig({
              value: formatDecimal(shiftDecimal(deficit.amount.replace('-', ''), 3), 1, locale),
              month: month(deficit.end),
            })}
          />
        ) : undefined,
        '/datorie':
          debtOk && mini.debt.last?.v ? (
            <Figure
              visual={<MiniLine points={mini.debt.series} />}
              text={m.hub_debt_fig({
                value: formatDecimal(mini.debt.last.v, 1, locale),
                year: String(mini.debt.last.x),
              })}
            />
          ) : undefined,
        '/drumuri': roads ? (
          <Figure
            visual={<MiniBars points={roads.series} />}
            text={m.hub_roads_fig({
              value: formatDecimal(shiftDecimal(roads.total, 9), 1, locale),
              from: String(roads.from),
              to: String(roads.to),
            })}
          />
        ) : undefined,
        '/localitati': (
          <Figure visual={<MiniMap paths={mini.map} w={mini.size.w} h={mini.size.h} />} />
        ),
      }}
    />
  )
}
