import { brotliDecompressSync, gunzipSync } from 'node:zlib'
import { describe, expect, it, vi } from 'vitest'
import { acceptedEncoding, createResponseCache } from './response-cache'

const html = (body: string, init: ResponseInit = {}) =>
  new Response(`<!doctype html>${body}`, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8', ...(init.headers as object) },
    ...init,
  })

function setup(opts = {}) {
  let renders = 0
  let t = 0
  const cache = createResponseCache(
    async (req) => {
      renders++
      const path = new URL(req.url).pathname
      if (path === '/missing') return new Response('nu', { status: 404 })
      if (path === '/cookie') return html('x', { headers: { 'set-cookie': 'a=b' } })
      if (path === '/json') return Response.json({ ok: true })
      return html(`pagina ${path} `.repeat(200))
    },
    { freshMs: 1000, staleMs: 5000, now: () => t, ...opts },
  )
  return {
    cache,
    renders: () => renders,
    tick: (ms: number) => {
      t += ms
    },
  }
}
const get = (path: string, headers: Record<string, string> = {}, method = 'GET') =>
  new Request(`https://exemplu.test${path}`, { method, headers })

describe('negocierea compresiei', () => {
  it('preferă brotli, apoi gzip, respectă q=0', () => {
    expect(acceptedEncoding('gzip, deflate, br')).toBe('br')
    expect(acceptedEncoding('gzip')).toBe('gzip')
    expect(acceptedEncoding('br;q=0, gzip')).toBe('gzip')
    expect(acceptedEncoding('identity')).toBeNull()
    expect(acceptedEncoding(null)).toBeNull()
  })
})

describe('cache de răspunsuri', () => {
  it('prima cerere randează, a doua vine din memorie', async () => {
    const { cache, renders } = setup()
    const a = await cache.handle(get('/p'))
    const b = await cache.handle(get('/p'))
    expect(a.headers.get('x-cache')).toBe('MISS')
    expect(b.headers.get('x-cache')).toBe('HIT')
    expect(renders()).toBe(1)
    expect(await b.text()).toContain('pagina /p')
  })

  it('cererile simultane partajează o singură randare', async () => {
    const { cache, renders } = setup()
    const all = await Promise.all([1, 2, 3, 4, 5].map(() => cache.handle(get('/p'))))
    expect(renders()).toBe(1)
    expect(all.every((r) => r.status === 200)).toBe(true)
  })

  it('comprimă brotli și gzip și răspunsul se decomprimă identic', async () => {
    const { cache } = setup()
    const plain = await (await cache.handle(get('/p'))).text()
    const br = await cache.handle(get('/p', { 'accept-encoding': 'br' }))
    expect(br.headers.get('content-encoding')).toBe('br')
    expect(brotliDecompressSync(Buffer.from(await br.arrayBuffer())).toString()).toBe(plain)
    const gz = await cache.handle(get('/p', { 'accept-encoding': 'gzip' }))
    expect(gz.headers.get('content-encoding')).toBe('gzip')
    expect(gunzipSync(Buffer.from(await gz.arrayBuffer())).toString()).toBe(plain)
    expect(Number(br.headers.get('content-length'))).toBeLessThan(plain.length / 5)
    expect(br.headers.get('vary')).toContain('accept-encoding')
  })

  it('ETag valid dă 304, fără corp', async () => {
    const { cache } = setup()
    const first = await cache.handle(get('/p', { 'accept-encoding': 'br' }))
    const etag = first.headers.get('etag') as string
    const again = await cache.handle(get('/p', { 'accept-encoding': 'br', 'if-none-match': etag }))
    expect(again.status).toBe(304)
    expect(await again.text()).toBe('')
  })

  it('după expirare servește vechiul și reîmprospătează în fundal', async () => {
    const { cache, renders, tick } = setup()
    await cache.handle(get('/p'))
    tick(1500)
    const stale = await cache.handle(get('/p'))
    expect(stale.headers.get('x-cache')).toBe('STALE')
    // Reîmprospătarea se termină asincron; se așteaptă înlocuirea intrării, nu un interval fix.
    await vi.waitFor(async () => {
      const fresh = await cache.handle(get('/p'))
      expect(fresh.headers.get('x-cache')).toBe('HIT')
    })
    expect(renders()).toBe(2)
  })

  it('peste fereastra SWR randează din nou', async () => {
    const { cache, renders, tick } = setup()
    await cache.handle(get('/p'))
    tick(7000)
    const r = await cache.handle(get('/p'))
    expect(r.headers.get('x-cache')).toBe('MISS')
    expect(renders()).toBe(2)
  })

  it('nu reține API, 404, cookie-uri, non-HTML sau metode ne-GET', async () => {
    const { cache, renders } = setup()
    for (const path of ['/api/x', '/missing', '/cookie', '/json']) {
      await cache.handle(get(path))
      await cache.handle(get(path))
    }
    expect(renders()).toBe(8)
    await cache.handle(get('/p', {}, 'POST'))
    await cache.handle(get('/p', {}, 'POST'))
    expect(renders()).toBe(10)
    expect(cache.stats().entries).toBe(0)
  })

  it('404 și JSON ajung la client neschimbate din prima randare', async () => {
    const { cache } = setup()
    const nf = await cache.handle(get('/missing'))
    expect(nf.status).toBe(404)
    expect(await nf.text()).toBe('nu')
    expect(await (await cache.handle(get('/json'))).json()).toEqual({ ok: true })
  })

  it('HEAD nu are corp, dar are antetele', async () => {
    const { cache } = setup()
    const r = await cache.handle(get('/p', {}, 'HEAD'))
    expect(r.status).toBe(200)
    expect(await r.text()).toBe('')
    expect(Number(r.headers.get('content-length'))).toBeGreaterThan(0)
  })

  it('plafonează memoria: scoate cele mai vechi intrări', async () => {
    const { cache, renders } = setup({ maxBytes: 5000 })
    for (const p of ['/a', '/b', '/c', '/d']) await cache.handle(get(p))
    expect(cache.stats().bytes).toBeLessThanOrEqual(5000)
    expect(cache.stats().entries).toBe(2)
    await cache.handle(get('/d')) // cea mai recentă rămâne
    expect(renders()).toBe(4)
    await cache.handle(get('/a')) // cea mai veche a fost scoasă
    expect(renders()).toBe(5)
  })
})
