/** Limite simple, în memorie, ca factura modelului să rămână sub control. */
export type Limits = { perIpPerHour: number; perDay: number }

export const defaultLimits = (): Limits => ({
  perIpPerHour: Number(process.env.ASSISTANT_PER_IP_HOUR ?? 20),
  perDay: Number(process.env.ASSISTANT_PER_DAY ?? 300),
})

export class RateLimiter {
  private perIp = new Map<string, number[]>()
  private day: { key: string; count: number } = { key: '', count: 0 }

  constructor(private limits: Limits = defaultLimits()) {}

  /** Întoarce true dacă cererea e permisă (și o numără). */
  allow(ip: string, now: Date = new Date()): boolean {
    const dayKey = now.toISOString().slice(0, 10)
    if (this.day.key !== dayKey) this.day = { key: dayKey, count: 0 }
    if (this.day.count >= this.limits.perDay) return false
    const hourAgo = now.getTime() - 3_600_000
    const recent = (this.perIp.get(ip) ?? []).filter((t) => t > hourAgo)
    if (recent.length >= this.limits.perIpPerHour) {
      this.perIp.set(ip, recent)
      return false
    }
    recent.push(now.getTime())
    this.perIp.set(ip, recent)
    this.day.count++
    return true
  }
}
