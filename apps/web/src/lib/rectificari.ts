import { z } from 'zod'

/** O corectură publicată: ce s-a schimbat, față de ce sursă, fără date personale ale celui care a semnalat. */
const entry = z.object({
  date: z.iso.date(),
  page: z.string().min(1),
  what: z.string().min(1),
  source: z.string().min(1),
  decision: z.enum(['corectat', 'respins', 'suspendat', 'revizuire oficială']),
})
const schema = z.object({ version: z.literal(1), entries: z.array(entry) })
export type Rectificare = z.infer<typeof entry>

const files = import.meta.glob('../data/rectificari.json', { import: 'default' })

export async function loadRectificari(): Promise<Rectificare[]> {
  const load = files['../data/rectificari.json']
  if (!load) return []
  return schema
    .parse(await load())
    .entries.slice()
    .sort((a, b) => b.date.localeCompare(a.date))
}
