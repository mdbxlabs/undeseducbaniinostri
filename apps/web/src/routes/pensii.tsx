import { createFileRoute } from '@tanstack/react-router'
import { ThemePage, themeTitle } from '../components/theme-page'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/pensii')({
  loader: ({ context }) => context.queryClient.ensureQueryData(themeIndicatorsQuery('pensii')),
  head: () => ({ meta: [{ title: `${themeTitle.pensii()} | ${m.site_name()}` }] }),
  component: () => <ThemePage theme="pensii" />,
})
