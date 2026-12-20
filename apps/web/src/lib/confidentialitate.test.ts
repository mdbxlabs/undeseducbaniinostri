import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = new URL('..', import.meta.url).pathname

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n)
    if (['paraglide', 'data', 'routeTree.gen.ts'].includes(n)) return []
    if (statSync(p).isDirectory()) return files(p)
    return /\.(tsx?|css)$/.test(n) && !/\.test\./.test(n) ? [p] : []
  })
}

const SURSE = files(ROOT).map((p) => ({ p, t: readFileSync(p, 'utf-8') }))

describe('confidențialitate: fără urmărire și fără resurse terțe', () => {
  const INTERZIS =
    /googletagmanager|google-analytics|gtag\(|\bplausible\.io|umami|matomo|hotjar|fbq\(|doubleclick|clarity\.ms|fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|unpkg\.com|cdnjs/i
  it('niciun cod de analiză, reclame sau CDN extern', () => {
    expect(SURSE.filter((s) => INTERZIS.test(s.t)).map((s) => s.p)).toEqual([])
  })
  it('niciun cookie scris din cod', () => {
    expect(
      SURSE.filter((s) => /document\.cookie|cookies\(\)|headers\.set\(.set-cookie/i.test(s.t)).map(
        (s) => s.p,
      ),
    ).toEqual([])
  })
})
