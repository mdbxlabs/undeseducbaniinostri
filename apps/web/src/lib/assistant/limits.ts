import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { isIP } from 'node:net'
import { dirname } from 'node:path'

/**
 * Limite pentru asistent, ca factura modelului să rămână sub control.
 *
 * Fereastra pe oră stă în memorie. Contoarele pe zi (total și pe rețea) se pot salva într-un
 * fișier pe un volum (`ASSISTANT_QUOTA_FILE`), ca un deploy sau o repornire să nu le reseteze.
 * Plafonul real de cost rămâne limita de cheltuială din consola furnizorului AI.
 */
export type Limits = { perIpPerHour: number; perIpPerDay: number; perDay: number }

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

export const defaultLimits = (): Limits => ({
  perIpPerHour: num(process.env.ASSISTANT_PER_IP_HOUR, 20),
  perIpPerDay: num(process.env.ASSISTANT_PER_IP_DAY, 60),
  perDay: num(process.env.ASSISTANT_PER_DAY, 300),
})

/** Ziua după ora României, ca plafonul să se reseteze la miezul nopții local. */
const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Bucharest',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})
export const quotaDay = (now: Date) => dayFormat.format(now)

/**
 * Cheia de rețea: IPv4 întreg; IPv6 pe /64, pentru că un singur abonat primește de obicei
 * o rețea /64 întreagă și altfel ar putea ocoli limita schimbând adresa.
 */
export function networkKey(address: string): string | null {
  const ip = address.trim()
  if (isIP(ip) === 4) return ip
  if (isIP(ip) !== 6 || ip.includes('%')) return null
  const mapped = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped?.[1]) return mapped[1]
  const [head = '', tail = ''] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const groups = ip.includes('::')
    ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
    : left
  return `${groups
    .slice(0, 4)
    .map((g) => g.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`
}

/**
 * Adresa clientului, din antetele puse de proxy-ul nostru.
 *
 * Primul element din `X-Forwarded-For` îl poate scrie oricine; ultimul e adăugat de Traefik,
 * deci pe el ne bazăm. În spatele Cloudflare se setează `ASSISTANT_IP_HEADER=cf-connecting-ip`
 * (doar dacă serverul primește trafic numai prin Cloudflare).
 */
export function clientKey(
  headers: Headers,
  trustedHeader = process.env.ASSISTANT_IP_HEADER,
): string {
  const raw = trustedHeader
    ? headers.get(trustedHeader)
    : headers.get('x-forwarded-for')?.split(',').at(-1)
  return (raw && networkKey(raw)) || 'necunoscut'
}

export type DayState = { day: string; total: number; perIp: Record<string, number> }

export interface QuotaStore {
  load(): DayState | null
  save(state: DayState): void
}

/** Salvare într-un fișier JSON, scris atomic (fișier temporar + redenumire). */
export function fileStore(path: string): QuotaStore {
  return {
    load() {
      try {
        const s = JSON.parse(readFileSync(path, 'utf8')) as DayState
        if (typeof s.day === 'string' && typeof s.total === 'number' && s.perIp) return s
      } catch {
        // Fișier lipsă sau stricat: pornim de la zero, nu oprim asistentul.
      }
      return null
    },
    save(state) {
      try {
        mkdirSync(dirname(path), { recursive: true })
        const tmp = `${path}.tmp`
        writeFileSync(tmp, JSON.stringify(state))
        renameSync(tmp, path)
      } catch (err) {
        console.error('asistent: nu pot salva cota', err instanceof Error ? err.message : '')
      }
    },
  }
}

export class RateLimiter {
  private hourly = new Map<string, number[]>()
  private state: DayState

  constructor(
    private limits: Limits = defaultLimits(),
    private store: QuotaStore | null = process.env.ASSISTANT_QUOTA_FILE
      ? fileStore(process.env.ASSISTANT_QUOTA_FILE)
      : null,
  ) {
    this.state = store?.load() ?? { day: '', total: 0, perIp: {} }
  }

  /** Întoarce true dacă cererea e permisă (și o numără). */
  allow(key: string, now: Date = new Date()): boolean {
    const day = quotaDay(now)
    if (this.state.day !== day) this.state = { day, total: 0, perIp: {} }
    if (this.state.total >= this.limits.perDay) return false
    if ((this.state.perIp[key] ?? 0) >= this.limits.perIpPerDay) return false

    const hourAgo = now.getTime() - 3_600_000
    const recent = (this.hourly.get(key) ?? []).filter((t) => t > hourAgo)
    if (recent.length >= this.limits.perIpPerHour) {
      this.hourly.set(key, recent)
      return false
    }
    recent.push(now.getTime())
    this.hourly.set(key, recent)
    if (this.hourly.size > 10_000) this.prune(hourAgo)

    this.state.total++
    this.state.perIp[key] = (this.state.perIp[key] ?? 0) + 1
    this.store?.save(this.state)
    return true
  }

  /** Memoria rămâne mărginită: scoatem rețelele fără cereri în ultima oră. */
  private prune(hourAgo: number) {
    for (const [k, ts] of this.hourly) if (!ts.some((t) => t > hourAgo)) this.hourly.delete(k)
  }
}
