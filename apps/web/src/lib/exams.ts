import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { isSourceActive } from './preview'
import { snapshot } from './snapshot'

const count = z.number().int().nonnegative()
const groups = <T extends z.ZodType>(item: T) =>
  z.object({
    total: item,
    residence: z.record(z.string(), item),
    counties: z.record(z.string(), item),
  })
const bac = z.object({ present: count, passed: count })
const en = z.object({ candidates: count, atLeast5: count, average: z.string() })
const snapshotSchema = z.object({
  sourceId: z.literal('mec-examene'),
  fetchedAt: z.string(),
  urls: z.array(z.url()),
  bac: z.record(z.string(), groups(bac)),
  en: z.record(z.string(), groups(en)),
})
export type Exams = z.infer<typeof snapshotSchema>

const read = snapshot('examene.json', (raw) => snapshotSchema.parse(raw))

export async function loadExams() {
  const data = await read()
  return { data, verified: isSourceActive('mec-examene') }
}

export const getExams = createServerFn({ method: 'GET' }).handler(() => loadExams())
export const examsQuery = queryOptions({ queryKey: ['exams'], queryFn: () => getExams() })

export const percent = (part: number, whole: number) => (whole ? (part / whole) * 100 : 0)

/** Ultimul an publicat și județele, de la cea mai mare rată de reușită la bacalaureat. */
export function countyRanking(data: Exams) {
  const year = Object.keys(data.bac).sort().at(-1)
  if (!year) return null
  const rows = Object.entries(data.bac[year]?.counties ?? {})
    .map(([county, v]) => ({
      county,
      rate: percent(v.passed, v.present),
      average: data.en[year]?.counties[county]?.average,
    }))
    .sort((a, b) => b.rate - a.rate)
  return { year, rows }
}
