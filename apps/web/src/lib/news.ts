import { queryOptions } from '@tanstack/react-query'
import { createServerFn } from '@tanstack/react-start'
import { authorizeSource, resources } from '@udbn/registry'
import { z } from 'zod'
import { isSourceActive } from './preview'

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

/**
 * Referință publică către un articol. Nu există câmpuri pentru textul articolului, descriere,
 * imagine, logo, titlul brut sau legături către persoane: când titlul nu e autorizat, `displayText`
 * este o formulă neutră și titlul original nu se stochează deloc.
 */
const item = z.object({
  id: z.string(),
  sourceId: z.string(),
  publisher: z.string(),
  url: z.url({ protocol: /^https$/ }),
  publishedAt: z.string().nullable(),
  displayMode: z.enum(['authorized_title', 'neutral_link']),
  displayText: z.string().min(1).max(300),
  // Teme necunoscute (adăugate în ETL înaintea site-ului) se ignoră, nu strică pagina.
  themes: z
    .array(z.string())
    .transform((xs) => xs.filter((x): x is Topic => (TOPICS as readonly string[]).includes(x))),
  classificationMethod: z.enum(['rule', 'embedding', 'manual']),
  classifiedAt: z.string(),
})
const snapshotSchema = z.object({
  sourceId: z.literal('presa-rss'),
  fetchedAt: z.string(),
  keepDays: z.number().int(),
  titleLimit: z.number().int().optional(),
  feeds: z.record(
    z.string(),
    z.object({
      name: z.string(),
      url: z.string(),
      status: z.enum(['ok', 'eroare', 'blocat']),
      items: z.number().int().optional(),
    }),
  ),
  items: z.array(item),
})
export type NewsItem = z.infer<typeof item>
export type NewsData = z.infer<typeof snapshotSchema> & {
  verified: boolean
  /** Câte publicații sunt aprobate pentru afișare de politica resurselor. */
  approvedFeeds: number
}

const files = import.meta.glob('../data/stiri.json', { import: 'default' })

/** O referință se afișează doar dacă politica publicației ei permite afișarea (a doua barieră, după ETL). */
const displayable = (sourceId: string): boolean =>
  authorizeSource(resources, sourceId, 'display').ok

export async function loadNews(): Promise<NewsData | null> {
  const load = files['../data/stiri.json']
  if (!load) return null
  const snap = snapshotSchema.parse(await load())
  const approved = resources.filter((r) => r.sourceId === 'presa-rss' && displayable(r.id))
  return {
    ...snap,
    items: snap.items.filter((i) => displayable(i.sourceId)),
    verified: isSourceActive('presa-rss'),
    approvedFeeds: approved.length,
  }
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
      (!f.topic || i.themes.includes(f.topic as Topic)) &&
      (!f.feed || i.sourceId === f.feed) &&
      (!q || i.displayText.toLocaleLowerCase('ro').includes(q)),
  )
}

function words(title: string): Set<string> {
  const plain = title.normalize('NFKD').replace(/\p{M}/gu, '').toLocaleLowerCase('ro')
  return new Set(plain.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4))
}

/**
 * Primele `n` referințe, fără aceeași știre preluată de mai multe publicații: un titlu se sare
 * când împarte cel puțin 60% din cuvintele de peste trei litere cu unul deja ales. Legăturile
 * neutre nu au titlu și nu se compară.
 */
export function distinctStories(items: readonly NewsItem[], n: number): NewsItem[] {
  const picked: { item: NewsItem; w: Set<string> | null }[] = []
  for (const item of items) {
    if (picked.length >= n) break
    const w = item.displayMode === 'authorized_title' ? words(item.displayText) : null
    const dup =
      w !== null &&
      picked.some((p) => {
        if (!p.w) return false
        let common = 0
        for (const x of w) if (p.w.has(x)) common++
        const union = w.size + p.w.size - common
        return union > 0 && common / union >= 0.6
      })
    if (!dup) picked.push({ item, w })
  }
  return picked.map((p) => p.item)
}
