import { z } from 'zod'
import { optionalSnapshot } from './snapshot'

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

const read = optionalSnapshot('rectificari.json', (raw) =>
  schema
    .parse(raw)
    .entries.slice()
    .sort((a, b) => b.date.localeCompare(a.date)),
)

export async function loadRectificari(): Promise<Rectificare[]> {
  return (await read()) ?? []
}
