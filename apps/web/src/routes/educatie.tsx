import { createFileRoute } from '@tanstack/react-router'
import { ExamResults } from '../components/exam-results'
import { PupilSpending } from '../components/pupil-spending'
import { ThemePage, themeTitle } from '../components/theme-page'
import { examsQuery } from '../lib/exams'
import { pupilSpendingQuery } from '../lib/extras'
import { themeIndicatorsQuery } from '../lib/indicators'
import { m } from '../paraglide/messages.js'

export const Route = createFileRoute('/educatie')({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(themeIndicatorsQuery('educatie')),
      context.queryClient.ensureQueryData(examsQuery),
      context.queryClient.ensureQueryData(pupilSpendingQuery),
    ]),
  head: () => ({ meta: [{ title: `${themeTitle.educatie()} | ${m.site_name()}` }] }),
  component: () => (
    <ThemePage theme="educatie">
      <PupilSpending />
      <ExamResults />
    </ThemePage>
  ),
})
