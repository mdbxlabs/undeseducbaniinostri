import { createFileRoute } from '@tanstack/react-router'
import { snapshot } from '../lib/snapshot'

const STATIC = [
  '/',
  '/bani',
  '/politica',
  '/harta',
  '/confidentialitate',
  '/termeni',
  '/asistent',
  '/mcp',
  '/buget',
  '/executie',
  '/datorie',
  '/societate',
  '/saracie',
  '/sanatate',
  '/educatie',
  '/pensii',
  '/economie',
  '/paine',
  '/costul-traiului',
  '/posturi',
  '/resurse',
  '/justitie',
  '/mobilitate',
  '/autostrazi',
  '/drumuri',
  '/fonduri',
  '/recente',
  '/localitati',
  '/compara',
  '/control',
  '/achizitii',
  '/contracte',
  '/achizitii-directe',
  '/camera',
  '/voturi',
  '/legislativ',
  '/alegeri',
  '/partide',
  '/institutii',
  '/surse',
  '/cum-citesti',
  '/glosar',
  '/starea-surselor',
  '/date',
  '/de-verificat',
  '/metodologie',
  '/suport',
]

type Budgets = { entities: { id: string; kind: string }[] }
type Chamber = { deputies: { id: string }[]; ended: { id: string }[] }

const localityPaths = snapshot('bugete-locale.json', (d: Budgets) =>
  d.entities.filter((e) => e.kind !== 'judet').map((e) => `/localitati/${e.id}`),
)
const deputyPaths = snapshot('cdep.json', (d: Chamber) =>
  [...d.deputies, ...d.ended].map((p) => `/deputati/${p.id}`),
)

/** Harta site-ului: paginile statice, fișa fiecărei localități și a fiecărui deputat. */
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const origin = new URL(request.url).origin
        const paths = [...STATIC, ...(await localityPaths()), ...(await deputyPaths())]
        const urls = paths.map((p) => `${origin}${p}`)
        const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
          .map((u) => `<url><loc>${u}</loc></url>`)
          .join('\n')}\n</urlset>\n`
        return new Response(body, {
          headers: {
            'content-type': 'application/xml; charset=utf-8',
            'cache-control': 'public, max-age=3600',
          },
        })
      },
    },
  },
})
