import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { clientKey, fileStore, networkKey, quotaDay, RateLimiter } from './limits'

const lim = (o: Partial<{ perIpPerHour: number; perIpPerDay: number; perDay: number }>) => ({
  perIpPerHour: 100,
  perIpPerDay: 100,
  perDay: 100,
  ...o,
})

describe('RateLimiter', () => {
  it('limitează pe rețea într-o oră și se resetează după', () => {
    const r = new RateLimiter(lim({ perIpPerHour: 2 }), null)
    const t = new Date('2026-12-11T10:00:00Z')
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('a', t)).toBe(false)
    expect(r.allow('b', t)).toBe(true)
    expect(r.allow('a', new Date('2026-12-11T11:01:00Z'))).toBe(true)
  })

  it('are un plafon zilnic global, resetat la miezul nopții în România', () => {
    const r = new RateLimiter(lim({ perDay: 2 }), null)
    const t = new Date('2026-12-11T10:00:00Z')
    expect(r.allow('a', t)).toBe(true)
    expect(r.allow('b', t)).toBe(true)
    expect(r.allow('c', t)).toBe(false)
    // 21:59 UTC = 23:59 la București: aceeași zi.
    expect(r.allow('c', new Date('2026-12-11T21:59:00Z'))).toBe(false)
    // 22:01 UTC = 00:01 la București: zi nouă.
    expect(r.allow('c', new Date('2026-12-11T22:01:00Z'))).toBe(true)
  })

  it('are un plafon zilnic pe rețea', () => {
    const r = new RateLimiter(lim({ perIpPerDay: 2 }), null)
    expect(r.allow('a', new Date('2026-12-11T08:00:00Z'))).toBe(true)
    expect(r.allow('a', new Date('2026-12-11T12:00:00Z'))).toBe(true)
    expect(r.allow('a', new Date('2026-12-11T16:00:00Z'))).toBe(false)
    expect(r.allow('b', new Date('2026-12-11T16:00:00Z'))).toBe(true)
  })

  it('păstrează contoarele zilei după repornire, prin fișier', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'cota-')), 'sub', 'cota.json')
    const t = new Date('2026-12-11T10:00:00Z')
    const first = new RateLimiter(lim({ perDay: 2 }), fileStore(path))
    expect(first.allow('a', t)).toBe(true)
    expect(first.allow('b', t)).toBe(true)
    expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({
      day: '2026-12-11',
      total: 2,
      perIp: { a: 1, b: 1 },
    })
    const restarted = new RateLimiter(lim({ perDay: 2 }), fileStore(path))
    expect(restarted.allow('c', t)).toBe(false)
  })

  it('pornește de la zero dacă fișierul e stricat', () => {
    const path = join(mkdtempSync(join(tmpdir(), 'cota-')), 'cota.json')
    writeFileSync(path, '{nu e json')
    const r = new RateLimiter(lim({ perDay: 1 }), fileStore(path))
    expect(r.allow('a', new Date('2026-12-11T10:00:00Z'))).toBe(true)
  })
})

describe('quotaDay', () => {
  it('folosește ora României', () => {
    expect(quotaDay(new Date('2026-12-31T22:30:00Z'))).toBe('2027-01-01')
  })
})

describe('networkKey', () => {
  it('IPv4 rămâne întreg', () => {
    expect(networkKey('203.0.113.7')).toBe('203.0.113.7')
  })
  it('IPv6 se grupează pe /64, indiferent de scriere', () => {
    expect(networkKey('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2::/64')
    expect(networkKey('2001:0db8:0001:0002:ffff:0:0:9')).toBe('2001:db8:1:2::/64')
    expect(networkKey('2001:db8::1')).toBe('2001:db8:0:0::/64')
  })
  it('IPv4 mapat în IPv6 devine IPv4', () => {
    expect(networkKey('::ffff:203.0.113.7')).toBe('203.0.113.7')
  })
  it('respinge ce nu e adresă', () => {
    expect(networkKey('nu-e-ip')).toBeNull()
    expect(networkKey('fe80::1%eth0')).toBeNull()
  })
})

describe('clientKey', () => {
  it('ia ultima adresă din X-Forwarded-For (pusă de proxy), nu prima', () => {
    const h = new Headers({ 'x-forwarded-for': '1.1.1.1, 203.0.113.7' })
    expect(clientKey(h, undefined)).toBe('203.0.113.7')
  })
  it('folosește antetul de încredere când e configurat', () => {
    const h = new Headers({ 'x-forwarded-for': '1.1.1.1', 'cf-connecting-ip': '198.51.100.2' })
    expect(clientKey(h, 'cf-connecting-ip')).toBe('198.51.100.2')
  })
  it('fără antet valid, o cheie comună', () => {
    expect(clientKey(new Headers(), undefined)).toBe('necunoscut')
  })
})
