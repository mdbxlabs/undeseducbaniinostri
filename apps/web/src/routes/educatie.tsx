import { createFileRoute } from '@tanstack/react-router'
import { ThemePage, themeTitle } from '../components/theme-page'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/educatie')({
  loader: ({ context }) => context.queryClient.ensureQueryData(themeIndicatorsQuery('educatie')),
  head: () => ({ meta: [{ title: `${themeTitle.educatie()} | ${m.site_name()}` }] }),
  component: () => <ThemePage theme="educatie" />,
})
