import { createFileRoute } from '@tanstack/react-router'
import { ThemePage, themeTitle } from '../components/theme-page'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/sanatate')({
  loader: ({ context }) => context.queryClient.ensureQueryData(themeIndicatorsQuery('sanatate')),
  head: () => ({ meta: [{ title: `${themeTitle.sanatate()} | ${m.site_name()}` }] }),
  component: () => <ThemePage theme="sanatate" />,
})
