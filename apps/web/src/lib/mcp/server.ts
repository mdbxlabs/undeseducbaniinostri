import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { z } from 'zod'
import { canExport, DATASETS, isVerified, PREVIEW } from './datasets'
import { exportManifest } from './manifest'
import { METODOLOGIE_MD, REGULI } from './metodologie'

const MAX_LIMIT = 200
const MAX_OFFSET = 1_000_000
const MAX_FILTERS = 10

const cache = new Map<string, Promise<Record<string, string | number | null>[]>>()
const rowsOf = (name: string, load: () => Promise<Record<string, string | number | null>[]>) => {
  let p = cache.get(name)
  if (!p) {
    p = load()
    cache.set(name, p)
  }
  return p
}

const json = (value: unknown) => ({
  content: [{ type: 'text' as const, text: JSON.stringify(value, null, 1) }],
})

export function createMcpServer() {
  const server = new McpServer(
    { name: 'undeseducbaniinostri', version: '1.0.0-pre' }, // x-release-please-version
    {
      instructions: `Date publice despre banii publici și legile României, doar pentru citire. Reguli: ${REGULI.join(' ')}`,
    },
  )

  server.registerTool(
    'list_datasets',
    {
      title: 'Lista seturilor de date',
      description:
        'Seturile de date disponibile, cu coloanele lor, sursa oficială și dacă sursa a fost verificată (automat sau de un om). Doar citire.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const list = await Promise.all(
        DATASETS.filter((d) => canExport(d.sourceId)).map(async (d) => ({
          name: d.name,
          description: d.description,
          sourceId: d.sourceId,
          verified: d.sourceId === 'registru' || isVerified(d.sourceId),
          columns: d.columns,
          rows: (await rowsOf(d.name, d.rows)).length,
        })),
      )
      return json({
        datasets: list,
        rules: REGULI,
      })
    },
  )

  server.registerTool(
    'query_dataset',
    {
      title: 'Interogare set de date',
      description:
        'Rânduri dintr-un set de date, filtrate prin egalitate pe coloane. Maximum 200 de rânduri pe cerere; folosește offset pentru paginare.',
      inputSchema: {
        dataset: z.string().max(64).describe('numele setului, din list_datasets'),
        filters: z
          .record(z.string().max(64), z.union([z.string().max(200), z.number()]))
          .refine((f) => Object.keys(f).length <= MAX_FILTERS, `cel mult ${MAX_FILTERS} filtre`)
          .optional()
          .describe('egalitate pe coloane, de ex. {"county": "Cluj", "year": 2025}'),
        limit: z.number().int().min(1).max(MAX_LIMIT).optional(),
        offset: z.number().int().min(0).max(MAX_OFFSET).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ dataset, filters, limit, offset }) => {
      const d = DATASETS.find((x) => x.name === dataset)
      if (!d || !canExport(d.sourceId)) {
        return { ...json({ error: `Set necunoscut: ${dataset}` }), isError: true }
      }
      const verified = d.sourceId === 'registru' || isVerified(d.sourceId)
      if (!verified && !PREVIEW) {
        return json({
          dataset,
          verified: false,
          message:
            'Sursa nu a fost încă verificată; datele nu sunt publicate (docs/VERIFICARE.md).',
        })
      }
      const unknown = Object.keys(filters ?? {}).filter((c) => !(c in d.columns))
      if (unknown.length) {
        return { ...json({ error: `Coloane necunoscute: ${unknown.join(', ')}` }), isError: true }
      }
      const all = await rowsOf(d.name, d.rows)
      const matched = all.filter((r) =>
        Object.entries(filters ?? {}).every(([c, v]) => String(r[c]) === String(v)),
      )
      const start = offset ?? 0
      const size = limit ?? 50
      return json({
        dataset,
        sourceId: d.sourceId,
        verified,
        manifest: exportManifest(d, all),
        total: matched.length,
        offset: start,
        rows: matched.slice(start, start + size),
      })
    },
  )

  server.registerResource(
    'metodologie',
    'udbn://metodologie',
    {
      title: 'Metodologie și reguli',
      description: 'Cum se citesc și se compară datele; ce nu se poate concluziona din ele.',
      mimeType: 'text/markdown',
    },
    async (uri) => ({
      contents: [{ uri: uri.href, mimeType: 'text/markdown', text: METODOLOGIE_MD }],
    }),
  )

  server.registerPrompt(
    'intrebare_civica',
    {
      title: 'Întrebare despre bani publici sau legi',
      description: 'Pregătește o întrebare cu regulile de metodă ale proiectului.',
      argsSchema: { intrebare: z.string().max(1000).describe('întrebarea, în română') },
    },
    ({ intrebare }) => ({
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `${METODOLOGIE_MD}\nFolosește list_datasets, apoi query_dataset. Întrebarea: ${intrebare}`,
          },
        },
      ],
    }),
  )

  return server
}
