import { createFileRoute } from '@tanstack/react-router'
import { ExamResults } from '../components/exam-results'
import { ThemePage, themeTitle } from '../components/theme-page'
import { examsQuery } from '../lib/exams'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/educatie')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(themeIndicatorsQuery('educatie')),
      context.queryClient.ensureQueryData(examsQuery),
    ]),
  head: () => ({ meta: [{ title: `${themeTitle.educatie()} | ${m.site_name()}` }] }),
  component: () => (
    <ThemePage theme="educatie">
      <ExamResults />
    </ThemePage>
  ),
})
