import { useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { QuestionList } from '../components/question-list'
import {
  headline,
  PreviewBanner,
  Shell,
  themePath,
  Unverified,
  valueFormatter,
} from '../components/theme-page'
import { indicatorsQuery, THEMES } from '../lib/indicators'
import { isOverview, NAV } from '../lib/site-navigation'
import { m } from '../paraglide/messages.js'
import { getLocale } from '../paraglide/runtime.js'

export const Route = createFileRoute('/societate')({
  loader: ({ context }) => context.queryClient.ensureQueryData(indicatorsQuery),
  head: () => ({ meta: [{ title: `${m.soc_title()} | ${m.site_name()}` }] }),
  component: SocietyPage,
})

const PREVIEW = import.meta.env.DEV || import.meta.env.VITE_PREVIEW === '1'

function SocietyPage() {
  const { data } = useSuspenseQuery(indicatorsQuery)
  const locale = getLocale()
  if (!data.verified && !PREVIEW) return <Unverified heading={m.soc_title()} lede={m.soc_lede()} />
  return (
    <Shell heading={m.soc_title()} lede={m.soc_lede()}>
      <PreviewBanner verified={data.verified} />
      <QuestionList
        pages={(NAV.find((x) => x.id === 'societate')?.pages ?? []).filter((p) => !isOverview(p))}
        extra={Object.fromEntries(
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
        )}
      />
    </Shell>
  )
}
