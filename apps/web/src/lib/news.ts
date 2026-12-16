import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { sources } from '@udbn/registry'
import { z } from 'zod'

export const TOPICS = [
  'buget',
  'datorie',
  'taxe',
  'fonduri-ue',
  'achizitii',
  'drumuri',
  'carburanti',
  'pensii',
  'sanatate',
  'educatie',
  'inflatie',
  'legi',
  'localitati',
] as const
export type Topic = (typeof TOPICS)[number]

/** Unde sunt datele oficiale pentru fiecare temă. */
export const TOPIC_PAGE: Record<Topic, string> = {
  buget: '/buget',
  datorie: '/datorie',
  taxe: '/executie',
  'fonduri-ue': '/fonduri',
  achizitii: '/achizitii',
  drumuri: '/drumuri',
  carburanti: '/mobilitate',
  pensii: '/pensii',
  sanatate: '/sanatate',
  educatie: '/educatie',
  inflatie: '/economie',
  legi: '/legislativ',
  localitati: '/localitati',
}

const item = z.object({
  id: z.string(),
  feed: z.string(),
  title: z.string(),
  url: z.url(),
  date: z.string().nullable(),
  // Teme necunoscute (adăugate în ETL înaintea site-ului) se ignoră, nu strică pagina.
  topics: z
    .array(z.string())
    .transform((xs) => xs.filter((x): x is Topic => (TOPICS as readonly string[]).includes(x))),
})
const snapshotSchema = z.object({
  sourceId: z.literal('presa-rss'),
  fetchedAt: z.string(),
  keepDays: z.number().int(),
  feeds: z.record(
    z.string(),
    z.object({
      name: z.string(),
      url: z.string(),
      status: z.enum(['ok', 'eroare']),
      items: z.number().int().optional(),
    }),
  ),
  items: z.array(item),
})
export type NewsItem = z.infer<typeof item>
export type NewsData = z.infer<typeof snapshotSchema> & { verified: boolean }

const files = import.meta.glob('../data/stiri.json', { import: 'default' })

export async function loadNews(): Promise<NewsData | null> {
  const load = files['../data/stiri.json']
  if (!load) return null
  const snap = snapshotSchema.parse(await load())
  const s = sources.find((x) => x.id === 'presa-rss')
  return { ...snap, verified: s?.status === 'activ' && s.verifiedAt !== null }
}

export const getNews = createServerFn({ method: 'GET' }).handler(() => loadNews())
export const newsQuery = queryOptions({ queryKey: ['news'], queryFn: () => getNews() })

export function filterNews(
  items: readonly NewsItem[],
  f: { topic?: string; feed?: string; text?: string },
): NewsItem[] {
  const q = (f.text ?? '').trim().toLocaleLowerCase('ro')
  return items.filter(
    (i) =>
      (!f.topic || i.topics.includes(f.topic as Topic)) &&
      (!f.feed || i.feed === f.feed) &&
      (!q || i.title.toLocaleLowerCase('ro').includes(q)),
  )
}
