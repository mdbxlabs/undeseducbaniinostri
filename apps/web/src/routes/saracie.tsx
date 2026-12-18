import { createFileRoute } from '@tanstack/react-router'
import { ThemePage, themeTitle } from '../components/theme-page'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/saracie')({
  loader: ({ context }) => context.queryClient.ensureQueryData(themeIndicatorsQuery('saracie')),
  head: () => ({ meta: [{ title: `${themeTitle.saracie()} | ${m.site_name()}` }] }),
  component: () => <ThemePage theme="saracie" />,
})
