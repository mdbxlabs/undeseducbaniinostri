/**
 * Instantaneele de date se citesc de pe disc, nu se compilează în server. În producție
 * (`DATA_REFRESH_URL`) se reîmprospătează din ramura principală, așa că datele noi ajung pe site
 * fără o publicare nouă. Copia din imagine rămâne rezerva: un fișier descărcat pe care codul
 * nu îl poate citi este ignorat.
 */

const EVERY_MS = 60 * 60 * 1000

const liveDir = () => process.env.DATA_LIVE_DIR ?? '/tmp/udbn-data'

async function baseDir() {
  const { join } = await import('node:path')
  return process.env.DATA_DIR ?? join(import.meta.dirname, '../data')
}

let started = false
const etags = new Map<string, string>()

/** Descarcă fișierele schimbate (cerere condiționată); o eroare lasă copia existentă. */
export async function refreshData(url: string): Promise<void> {
  const { mkdir, readdir, rename, writeFile } = await import('node:fs/promises')
  const { join } = await import('node:path')
  await mkdir(liveDir(), { recursive: true })
  for (const file of await readdir(await baseDir())) {
    if (!file.endsWith('.json')) continue
    try {
      const etag = etags.get(file)
      const res = await fetch(`${url}/${file}`, {
        headers: etag ? { 'if-none-match': etag } : {},
        signal: AbortSignal.timeout(60_000),
      })
      if (res.status === 304) continue
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const target = join(liveDir(), file)
      await writeFile(`${target}.tmp`, Buffer.from(await res.arrayBuffer()))
      await rename(`${target}.tmp`, target)
      const next = res.headers.get('etag')
      if (next) etags.set(file, next)
    } catch (error) {
      console.warn(`date: ${file} nu s-a reîmprospătat (${(error as Error).message})`)
    }
  }
}

function start() {
  const url = process.env.DATA_REFRESH_URL
  if (started || !url) return
  started = true
  const run = () => refreshData(url).catch((e) => console.warn(`date: ${(e as Error).message}`))
  void run()
  setInterval(run, EVERY_MS).unref()
}

/** Fișierul de folosit: cel descărcat, dacă există, altfel cel din imagine. */
async function locate(file: string) {
  const { stat } = await import('node:fs/promises')
  const { join } = await import('node:path')
  const base = join(await baseDir(), file)
  for (const path of [join(liveDir(), file), base]) {
    const info = await stat(path).catch(() => null)
    if (info) return { path, base, version: `${path}:${info.mtimeMs}` }
  }
  return null
}

/**
 * Rezultatul lui `build` peste un instantaneu, recalculat numai când fișierul se schimbă.
 * Întoarce `null` dacă fișierul nu există.
 */
export function optionalSnapshot<R, T>(file: string, build: (raw: R) => T | Promise<T>) {
  let version: string | undefined
  let value: Promise<T> | undefined

  return async (): Promise<T | null> => {
    start()
    const found = await locate(file)
    if (!found) return null
    if (found.version !== version) {
      version = found.version
      const previous = value
      value = (async () => {
        const { readFile } = await import('node:fs/promises')
        const from = async (path: string) => build(JSON.parse(await readFile(path, 'utf8')) as R)
        try {
          return await from(found.path)
        } catch (error) {
          if (found.path === found.base) throw error
          console.warn(`date: ${file} descărcat nu poate fi citit (${(error as Error).message})`)
          return previous ?? from(found.base)
        }
      })()
      value.catch(() => {
        version = undefined
        value = undefined
      })
    }
    return value as Promise<T>
  }
}

/** Ca `optionalSnapshot`, pentru fișierele fără de care pagina nu există. */
export function snapshot<R, T>(file: string, build: (raw: R) => T | Promise<T>) {
  const load = optionalSnapshot(file, build)
  return async (): Promise<T> => {
    const value = await load()
    if (value === null) throw new Error(`Lipsește instantaneul ${file}`)
    return value
  }
}
