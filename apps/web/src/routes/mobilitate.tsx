import { createFileRoute, Link } from '@tanstack/react-router'
import { FuelSection } from '../components/fuel-section'
import { RoadRegionsSection } from '../components/road-regions-section'
import { ThemePage, themeTitle } from '../components/theme-page'
import { fuelQuery } from '../lib/fuel'
import { themeIndicatorsQuery } from '../lib/indicators'
import { roadRegionsQuery } from '../lib/road-regions'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/mobilitate')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(themeIndicatorsQuery('mobilitate')),
      context.queryClient.ensureQueryData(fuelQuery),
      context.queryClient.ensureQueryData(roadRegionsQuery),
    ]),
  head: () => ({ meta: [{ title: `${themeTitle.mobilitate()} | ${m.site_name()}` }] }),
  component: () => (
    <ThemePage theme="mobilitate">
      <RoadRegionsSection />
      <FuelSection />
      <p className="mt-12">
        <Link to="/drumuri">{m.roads_nav_note()}</Link>
      </p>
    </ThemePage>
  ),
})
