import { promisify } from 'node:util'
import { brotliCompress, constants, gzip } from 'node:zlib'

/**
 * Cache de răspunsuri HTML în memorie, în fața randării SSR.
 *
 * Datele sunt coapte în imagine, deci paginile nu se schimbă între două deploy-uri; singurul timp
 * care contează este cel pe care îl anunță deja antetul `cache-control` (s-maxage=300, SWR 24 h).
 * Cache-ul respectă aceeași semantică, așa că un CDN în față se comportă la fel.
 *  - un răspuns proaspăt se servește din memorie, fără randare;
 *  - unul expirat (în fereastra SWR) se servește imediat și se reîmprospătează în fundal;
 *  - cererile simultane pentru aceeași pagină partajează o singură randare (fără stampede);
 *  - corpul se comprimă o dată (brotli sau gzip) și se păstrează comprimat; ETag + 304.
 * Se rețin doar GET/HEAD cu status 200, text/html, fără Set-Cookie; memoria e plafonată.
 */
const brotli = promisify(brotliCompress)
const gz = promisify(gzip)

export type CacheOptions = {
  /** Cât timp un răspuns e proaspăt (ms). */
  freshMs: number
  /** Cât timp după aceea se servește vechi, cu reîmprospătare în fundal (ms). */
  staleMs: number
  /** Plafon total pentru corpurile reținute (octeți, necomprimate + comprimate). */
  maxBytes: number
  /** Cel mai mare răspuns reținut (octeți). */
  maxEntryBytes: number
  /** Prefixe de cale care nu se rețin niciodată. */
  bypass: string[]
  now?: () => number
}

type Entry = {
  headers: [string, string][]
  status: number
  identity: Uint8Array
  etag: string
  storedAt: number
  br?: Uint8Array
  gz?: Uint8Array
  bytes: number
}

export const DEFAULTS: CacheOptions = {
  freshMs: 300_000,
  staleMs: 86_400_000,
  maxBytes: 64 * 1024 * 1024,
  maxEntryBytes: 3 * 1024 * 1024,
  bypass: ['/api/', '/_serverFn/'],
}

export function acceptedEncoding(header: string | null): 'br' | 'gzip' | null {
  if (!header) return null
  const accepted = new Map<string, number>()
  for (const part of header.split(',')) {
    const [name, ...params] = part.trim().split(';')
    const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='))
    accepted.set((name ?? '').toLowerCase(), q ? Number(q.slice(2)) : 1)
  }
  if ((accepted.get('br') ?? 0) > 0) return 'br'
  if ((accepted.get('gzip') ?? 0) > 0) return 'gzip'
  return null
}

async function etagOf(body: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', body as BufferSource)
  return Buffer.from(digest).toString('base64url').slice(0, 22)
}

export function createResponseCache(
  render: (req: Request) => Promise<Response>,
  options: Partial<CacheOptions> = {},
) {
  const o: CacheOptions = { ...DEFAULTS, ...options }
  const now = o.now ?? Date.now
  const entries = new Map<string, Entry>() // ordinea inserării = LRU (o intrare citită se reinserează)
  const inflight = new Map<string, Promise<Entry | null>>()
  let total = 0

  const cacheable = (req: Request, url: URL) =>
    (req.method === 'GET' || req.method === 'HEAD') &&
    !o.bypass.some((p) => url.pathname.startsWith(p)) &&
    !req.headers.has('authorization') &&
    !req.headers.has('range')

  function remember(key: string, entry: Entry) {
    const old = entries.get(key)
    if (old) total -= old.bytes
    entries.delete(key)
    entries.set(key, entry)
    total += entry.bytes
    for (const [k, v] of entries) {
      if (total <= o.maxBytes) break
      if (k === key) continue
      entries.delete(k)
      total -= v.bytes
    }
  }

  type Built = { entry: Entry } | { pass: Response }

  async function build(key: string, req: Request): Promise<Built> {
    const res = await render(req)
    const type = res.headers.get('content-type') ?? ''
    if (res.status !== 200 || !type.startsWith('text/html') || res.headers.has('set-cookie')) {
      return { pass: res }
    }
    const identity = new Uint8Array(await res.arrayBuffer())
    const headers: [string, string][] = []
    res.headers.forEach((v, k) => {
      if (!['content-length', 'content-encoding', 'transfer-encoding', 'etag'].includes(k)) {
        headers.push([k, v])
      }
    })
    const entry: Entry = {
      headers,
      status: 200,
      identity,
      etag: await etagOf(identity),
      storedAt: now(),
      bytes: identity.byteLength,
    }
    if (identity.byteLength > o.maxEntryBytes) {
      // Prea mare ca să fie reținut: se servește o dată, fără a intra în cache.
      return { pass: new Response(identity as BodyInit, { status: 200, headers }) }
    }
    remember(key, entry)
    return { entry }
  }

  /** Un singur randat pe cheie; cei care vin în timpul lui așteaptă rezultatul. */
  function lead(key: string, req: Request) {
    let pass: Response | null = null
    const p = build(key, req)
      .then((r) => {
        if ('pass' in r) {
          pass = r.pass
          return null
        }
        return r.entry
      })
      .finally(() => inflight.delete(key))
    inflight.set(key, p)
    return { p, takePass: () => pass }
  }

  function grow(entry: Entry, n: number) {
    entry.bytes += n
    if ([...entries.values()].includes(entry)) total += n
  }

  async function body(entry: Entry, enc: 'br' | 'gzip' | null): Promise<Uint8Array> {
    if (enc === 'br') {
      if (!entry.br) {
        entry.br = await brotli(entry.identity, {
          params: {
            [constants.BROTLI_PARAM_QUALITY]: 5,
            [constants.BROTLI_PARAM_SIZE_HINT]: entry.identity.byteLength,
          },
        })
        grow(entry, entry.br.byteLength)
      }
      return entry.br
    }
    if (enc === 'gzip') {
      if (!entry.gz) {
        entry.gz = await gz(entry.identity, { level: 6 })
        grow(entry, entry.gz.byteLength)
      }
      return entry.gz
    }
    return entry.identity
  }

  async function respond(req: Request, entry: Entry, state: 'HIT' | 'MISS' | 'STALE') {
    const enc = acceptedEncoding(req.headers.get('accept-encoding'))
    const etag = `"${entry.etag}${enc ? `-${enc}` : ''}"`
    const headers = new Headers(entry.headers)
    headers.set('etag', etag)
    headers.set('x-cache', state)
    headers.append('vary', 'accept-encoding')
    headers.set('age', String(Math.max(0, Math.floor((now() - entry.storedAt) / 1000))))
    const sent = req.headers.get('if-none-match')
    if (sent?.split(',').some((t) => t.trim() === etag)) {
      headers.delete('content-type')
      return new Response(null, { status: 304, headers })
    }
    if (enc) headers.set('content-encoding', enc)
    const payload = await body(entry, enc)
    headers.set('content-length', String(payload.byteLength))
    return new Response(req.method === 'HEAD' ? null : (payload as BodyInit), {
      status: entry.status,
      headers,
    })
  }

  async function handle(req: Request): Promise<Response> {
    const url = new URL(req.url)
    if (!cacheable(req, url)) return render(req)
    const key = url.pathname + url.search
    const hit = entries.get(key)
    if (hit) {
      const age = now() - hit.storedAt
      if (age < o.freshMs) {
        remember(key, hit)
        return respond(req, hit, 'HIT')
      }
      if (age < o.freshMs + o.staleMs) {
        remember(key, hit)
        if (!inflight.has(key)) lead(key, req.clone()).p.catch(() => {})
        return respond(req, hit, 'STALE')
      }
      entries.delete(key)
      total -= hit.bytes
    }
    const waiting = inflight.get(key)
    if (waiting) {
      const entry = await waiting
      return entry ? respond(req, entry, 'MISS') : render(req)
    }
    const { p, takePass } = lead(key, req)
    const entry = await p
    if (entry) return respond(req, entry, 'MISS')
    return takePass() ?? render(req)
  }

  return {
    handle,
    stats: () => ({ entries: entries.size, bytes: total }),
    clear: () => {
      entries.clear()
      total = 0
    },
  }
}
