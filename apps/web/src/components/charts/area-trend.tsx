import { Area, AreaChart, ChartTooltip, Grid, XAxis, YAxis } from 'bklit-tanstack-charts'
import { ReportChart } from '../report-chart'

export type AreaPoint = { year: number; value: string | null }

/**
 * Grafic de arie (Bklit pe TanStack Charts) pentru o serie anuală.
 * Poziția pe ecran folosește numărul; cifrele afișate în indiciu sunt textul exact formatat.
 * Anii fără valoare lipsesc din grafic: lipsa nu e zero.
 */
export function AreaTrend({
  points,
  label,
  format,
  ariaLabel,
  ariaDescription,
  scale = 1,
  formatTick,
}: {
  points: AreaPoint[]
  label: string
  format: (v: string) => string
  ariaLabel: string
  ariaDescription?: string
  /** împarte valoarea doar pentru poziționare (ex. milioane → miliarde) */
  scale?: number
  formatTick?: (n: number) => string
}) {
  const known = points.filter((p): p is { year: number; value: string } => p.value !== null)
  const exact = new Map(known.map((p) => [p.year, p.value]))
  const data = known.map((p) => ({
    date: new Date(Date.UTC(p.year, 0, 1)),
    v: Number(p.value) / scale,
  }))
  return (
    <>
      <AreaChart
        data={data}
        ariaLabel={ariaLabel}
        ariaDescription={ariaDescription}
        aspectRatio="2.4 / 1"
        margin={{ top: 24, right: 24, bottom: 36, left: 56 }}
      >
        <Grid horizontal />
        <Area dataKey="v" />
        <XAxis formatValue={(d) => String(d.getUTCFullYear())} />
        <YAxis formatValue={formatTick} />
        <ChartTooltip
          showDatePill={false}
          content={({ point }) => {
            const year = new Date(point.date as Date).getUTCFullYear()
            const v = exact.get(year)
            return (
              <div className="grid gap-1 text-sm">
                <strong>{year}</strong>
                <span>
                  {label}: {v ? format(v) : '—'}
                </span>
              </div>
            )
          }}
        />
      </AreaChart>
      <ReportChart
        label={ariaLabel}
        values={known.slice(-1).map((p) => `${label}: ${format(p.value as string)} (${p.year})`)}
      />
    </>
  )
}
