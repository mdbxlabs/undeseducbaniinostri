import { createFileRoute } from '@tanstack/react-router'
import { sources } from '@udbn/registry'

/** Contract HTTP public pentru registrul surselor (folosit și de viitorul server MCP). */
export const Route = createFileRoute('/api/surse')({
  server: {
    handlers: {
      GET: () =>
        Response.json(
          { sources },
          { headers: { 'cache-control': 'public, max-age=300, stale-while-revalidate=3600' } },
        ),
    },
  },
})
