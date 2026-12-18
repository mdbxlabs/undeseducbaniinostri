import handler from '@tanstack/react-start/server-entry'
import { createResponseCache } from './lib/response-cache'
import { paraglideMiddleware } from './paraglide/server.js'

// Paraglide detectează limba din URL/cookie pentru fiecare cerere, izolat prin AsyncLocalStorage.
const render = (req: Request): Promise<Response> =>
  paraglideMiddleware(req, () => handler.fetch(req))

// Datele sunt în imagine: paginile nu se schimbă între deploy-uri. Cache-ul în memorie (HTML
// comprimat o dată, stale-while-revalidate, o singură randare pe pagină) are aceeași semantică
// ca antetul `cache-control` trimis deja către CDN. CACHE_RASPUNSURI=0 îl oprește.
const enabled = process.env.CACHE_RASPUNSURI !== '0' && process.env.NODE_ENV === 'production'
const cache = createResponseCache(render)

// După pornire, paginile principale se randează o dată, pe rând, ca primul vizitator să nu plătească
// încărcarea modulelor și a datelor (prima randare a unei pagini mari durează peste o secundă).
const WARM = [
  '/',
  '/bani',
  '/datorie',
  '/executie',
  '/institutii',
  '/localitati',
  '/fonduri',
  '/achizitii',
  '/contracte',
  '/drumuri',
  '/legislativ',
  '/partide',
  '/camera',
  '/alegeri',
  '/stiri',
  '/harta',
  '/control',
]
if (enabled) {
  setTimeout(async () => {
    for (const path of WARM) {
      try {
        await cache.handle(
          new Request(`http://localhost${path}`, { headers: { 'accept-encoding': 'br' } }),
        )
      } catch {
        // o pagină care nu se randează la încălzire nu oprește serverul
      }
      await new Promise((r) => setTimeout(r, 250))
    }
  }, 3000).unref()
}

export default {
  fetch(req: Request): Promise<Response> {
    return enabled ? cache.handle(req) : render(req)
  },
}
