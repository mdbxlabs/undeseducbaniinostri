import { createFileRoute } from '@tanstack/react-router'
import { loadRoadsAwards } from '../lib/roads'

/**
 * Premiile pentru căutarea din /drumuri, ca fișier separat: pagina nu mai le poartă în HTML.
 * Răspunsul e același pentru toți și se schimbă doar la deploy, deci poate fi reținut.
 */
export const Route = createFileRoute('/data/drumuri.json')({
  server: {
    handlers: {
      GET: async () =>
        new Response(JSON.stringify(await loadRoadsAwards()), {
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400',
          },
        }),
    },
  },
})
