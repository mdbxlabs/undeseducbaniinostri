import { clientKey, RateLimiter } from '../assistant/limits'
import { SITE_URL } from '../site'

/** Limitele serverului MCP public: mărimea cererii, ritmul pe rețea și originea din browser. */
export const MAX_BODY_BYTES = 64 * 1024

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

export function createLimiter() {
  // Fără plafon global și fără fișier: limita e doar pe rețea, ca un client să nu-i blocheze pe ceilalți.
  return new RateLimiter(
    {
      perIpPerHour: num(process.env.MCP_PER_IP_HOUR, 600),
      perIpPerDay: num(process.env.MCP_PER_IP_DAY, 5000),
      perDay: Number.MAX_SAFE_INTEGER,
    },
    null,
  )
}

/**
 * Originile permise din browser. Clienții care se conectează de pe server (fără antet `Origin`)
 * trec; o origine necunoscută primește 403, cum cere specificația MCP.
 */
export function allowedOrigins(extra = process.env.MCP_ALLOWED_ORIGINS): Set<string> {
  const list = [SITE_URL, ...(extra ?? '').split(',')].map((o) => o.trim()).filter(Boolean)
  return new Set(list)
}

const eroare = (status: number, mesaj: string, headers: Record<string, string> = {}) =>
  Response.json({ eroare: mesaj }, { status, headers })

/** Verificări înainte de protocol; întoarce un răspuns de respingere sau null dacă cererea trece. */
export function respinge(
  request: Request,
  limiter: RateLimiter,
  origins = allowedOrigins(),
): Response | null {
  const origin = request.headers.get('origin')
  if (origin && !origins.has(origin)) return eroare(403, 'Origine nepermisă.')
  const size = Number(request.headers.get('content-length') ?? 0)
  if (size > MAX_BODY_BYTES) return eroare(413, 'Cerere prea mare.')
  if (!limiter.allow(clientKey(request.headers))) {
    return eroare(429, 'Prea multe cereri. Încearcă mai târziu.', { 'retry-after': '3600' })
  }
  return null
}
