import { createFileRoute } from '@tanstack/react-router'
import { SectionHub } from '../components/section-hub'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/politica')({
  head: () => ({ meta: [{ title: `${m.navs_politics()} | ${m.site_name()}` }] }),
  component: () => <SectionHub id="politica" />,
})
