import { Bar, BarChart, BarXAxis, Grid } from 'bklit-tanstack-charts'
import { ReportChart } from '../report-chart'

export type StackRow = {
  name: string
  /** segmentul închis (partea) și restul până la total, doar pentru poziționare */
  part: number
  rest: number
}

/**
 * Bare suprapuse (Bklit): o parte dintr-un total, în aceeași nuanță, închis/deschis.
 * Rândurile cu valori lipsă nu se desenează; lipsa nu e zero. Fără indiciu: versiunea
 * curentă a pachetului arată în indiciu numerele brute; cifrele exacte sunt în tabelul alăturat.
 */
export function StackedBars({
  data,
  ariaLabel,
  ariaDescription,
}: {
  data: StackRow[]
  ariaLabel: string
  ariaDescription?: string
}) {
  return (
    <>
      <BarChart
        data={data.map((r) => ({ name: r.name, part: r.part, rest: r.rest }))}
        stacked
        stackGap={2}
        ariaLabel={ariaLabel}
        ariaDescription={ariaDescription}
        aspectRatio="2 / 1"
        margin={{ top: 16, right: 16, bottom: 32, left: 48 }}
      >
        <Grid horizontal />
        <Bar dataKey="part" fill="var(--chart-1)" />
        <Bar dataKey="rest" fill="var(--chart-4)" />
        <BarXAxis />
      </BarChart>
      <ReportChart label={ariaLabel} />
    </>
  )
}
