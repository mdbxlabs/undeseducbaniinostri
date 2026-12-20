import { createFileRoute } from '@tanstack/react-router'
import { canExport, DATASETS, isVerified, PREVIEW } from '../../lib/mcp/datasets'
import { toCsv } from '../../lib/mcp/export'
import { exportManifest } from '../../lib/mcp/manifest'

/** Descărcare publică a seturilor de date: ?format=csv (implicit) sau ?format=json. Doar citire. */
async function handle(request: Request, nume: string): Promise<Response> {
  const d = DATASETS.find((x) => x.name === nume)
  if (!d) return Response.json({ eroare: 'Set necunoscut.' }, { status: 404 })
  const verified = d.sourceId === 'registru' || isVerified(d.sourceId)
  if (!verified && !PREVIEW) {
    return Response.json(
      { eroare: 'Sursa nu a fost încă verificată; datele nu sunt publicate.' },
      { status: 403 },
    )
  }
  if (!canExport(d.sourceId)) {
    return Response.json(
      {
        eroare:
          'Redistribuirea brută a acestui set nu este autorizată de politica sursei (pagina Licențe); datele pot fi consultate pe site.',
      },
      { status: 403 },
    )
  }
  const rows = await d.rows()
  const manifest = exportManifest(d, rows)
  const url = new URL(request.url)
  const json = url.searchParams.get('format') === 'json'
  const headers = {
    'content-type': json ? 'application/json; charset=utf-8' : 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="${d.name}.${json ? 'json' : 'csv'}"`,
    'x-sursa': d.sourceId,
    'x-verificat': String(verified),
    'x-licenta': manifest.licenseId ?? 'conform-sursei',
    'x-atribuire': encodeURIComponent(manifest.attribution ?? ''),
    'x-manifest-sha256': manifest.sha256,
  }
  const body = json
    ? JSON.stringify({ dataset: d.name, sourceId: d.sourceId, verified, manifest, rows })
    : toCsv(Object.keys(d.columns), rows)
  return new Response(body, { headers })
}

export const Route = createFileRoute('/api/date/$nume')({
  server: { handlers: { GET: ({ request, params }) => handle(request, params.nume) } },
})
