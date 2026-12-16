import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { MiniBars, MiniLine, MiniMap } from '../components/minis'
import { SectionHub } from '../components/section-hub'
import { formatDecimal, shiftDecimal } from '../lib/decimal'
import { highlightsQuery } from '../lib/highlights'
import { homeMinisQuery } from '../lib/home'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/bani')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(homeMinisQuery),
      context.queryClient.ensureQueryData(highlightsQuery),
    ]),
  head: () => ({ meta: [{ title: `${m.navs_money()} | ${m.site_name()}` }] }),
  component: MoneyHub,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function Figure({ visual, text }: { visual?: ReactNode; text?: string }) {
  return (
    <span className="grid w-full max-w-[14rem] gap-2 md:justify-items-end">
      {visual ? <span className="block w-full">{visual}</span> : null}
      {text ? <span className="font-bold tabular-nums text-ink">{text}</span> : null}
    </span>
  )
}

function MoneyHub() {
  const { data: mini } = useSuspenseQuery(homeMinisQuery)
  const { data: hl } = useSuspenseQuery(highlightsQuery)
  const locale = getLocale()
  const debtOk = mini.debt.verified || PREVIEW
  const roads = mini.roads && (mini.roads.verified || PREVIEW) ? mini.roads : null
  const deficit = hl.deficit && (hl.deficit.verified || PREVIEW) ? hl.deficit : null
  const month = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString('ro-RO', { month: 'long', year: 'numeric' })
  return (
    <SectionHub
      id="bani"
      extra={{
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
