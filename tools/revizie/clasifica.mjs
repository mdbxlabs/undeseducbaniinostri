#!/usr/bin/env node
// Clasifică riscul unui instantaneu nou față de versiunea de pe main: verde, risc sau blocat.
// verde  → se poate publica automat; risc → PR cu dovezile, publicat după „/aproba” de la un om;
// blocat → nu se publică, se deschide o problemă.
// Folosire: node tools/revizie/clasifica.mjs <fișier> [--base origin/main] → JSON pe stdout.
// Nu atinge verifiedAt: verificarea sursei o face workflow-ul „Verificarea surselor”.
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'

const args = process.argv.slice(2)
const file = args[0]
const base = args.includes('--base') ? args[args.indexOf('--base') + 1] : 'origin/main'
const DATA = 'apps/web/src/data'

const blocat = []
const risc = []
const info = []

const read = (s) => {
  try {
    return JSON.parse(s)
  } catch {
    return undefined
  }
}
const now = read(readFileSync(file, 'utf8'))
let prevText = null
try {
  prevText = execFileSync('git', ['show', `${base}:${file}`], { maxBuffer: 1 << 29 }).toString()
} catch {}
const prev = prevText === null ? null : read(prevText)

if (now === undefined) blocat.push('fișierul nou nu e JSON valid')
// Un fișier nou a trecut deja contractul de date (testele web rulează înainte de clasificare).
if (prevText === null) info.push('fișier nou: prima publicare, validată de contractul de date')

/** Lungimea fiecărui tablou de pe primele două niveluri. */
function arrays(o, path = '', depth = 0, out = {}) {
  if (!o || typeof o !== 'object' || depth > 1) return out
  for (const [k, v] of Object.entries(o)) {
    const p = path ? `${path}.${k}` : k
    if (Array.isArray(v)) out[p] = v.length
    else if (v && typeof v === 'object') arrays(v, p, depth + 1, out)
  }
  return out
}

if (now && prev) {
  for (const k of ['sourceId', 'dataset']) {
    if (prev[k] !== undefined && now[k] !== prev[k])
      blocat.push(`${k} s-a schimbat: ${prev[k]} → ${now[k]}`)
  }
  if (prev.url !== undefined && now.url !== prev.url)
    risc.push(`adresa sursei s-a schimbat: ${prev.url} → ${now.url}`)
  if (prev.fetchedAt && now.fetchedAt && now.fetchedAt < prev.fetchedAt)
    risc.push(
      `data descărcării (${now.fetchedAt}) e mai veche decât cea publicată (${prev.fetchedAt})`,
    )
  // Un câmp adăugat vine dintr-o schimbare de cod deja integrată și validată de contract; un
  // câmp dispărut poate ascunde date, deci cere o decizie.
  const kNow = new Set(Object.keys(now))
  const kPrev = new Set(Object.keys(prev))
  const scoase = [...kPrev].filter((k) => !kNow.has(k))
  const adaugate = [...kNow].filter((k) => !kPrev.has(k))
  if (scoase.length) risc.push(`câmpuri de sus dispărute: ${scoase.join(', ')}`)
  if (adaugate.length) info.push(`câmpuri de sus noi: ${adaugate.join(', ')}`)
  const a = arrays(now)
  const b = arrays(prev)
  for (const [p, n] of Object.entries(b)) {
    const m = a[p] ?? 0
    if (n === 0) continue
    const drop = (n - m) / n
    if (drop > 0.5)
      blocat.push(`${p}: ${n} → ${m} elemente (scădere de ${Math.round(drop * 100)}%)`)
    else if (drop > 0.05)
      risc.push(`${p}: ${n} → ${m} elemente (scădere de ${Math.round(drop * 100)}%)`)
    else if (m !== n) info.push(`${p}: ${n} → ${m} elemente`)
  }
  const sizeRatio =
    Buffer.byteLength(JSON.stringify(now)) / Math.max(1, Buffer.byteLength(prevText))
  if (sizeRatio < 0.7 || sizeRatio > 1.6)
    risc.push(`dimensiunea s-a schimbat de ${sizeRatio.toFixed(2)} ori`)
}

// Prerevizia pe sector: erorile blochează; avertismentele NOI (care nu erau pe main) cer un om.
function revizie(dir, withBase) {
  try {
    const a = ['tools/revizie/revizie-date.mjs', '--json', ...(withBase ? ['--base', base] : [])]
    return JSON.parse(
      execFileSync('node', a, {
        env: { ...process.env, REVIZIE_DIR: dir },
        maxBuffer: 1 << 28,
      }).toString(),
    )
  } catch (e) {
    const out = e.stdout?.toString()
    return out
      ? JSON.parse(out)
      : { errors: [`prerevizia nu a rulat: ${e.message}`], warnings: [], notes: [] }
  }
}
const nowRev = revizie(DATA, true)
let baseRev = { errors: [], warnings: [], notes: [] }
if (prevText !== null) {
  const dir = join(tmpdir(), `revizie-base-${process.pid}`)
  mkdirSync(dir, { recursive: true })
  for (const f of execFileSync('git', ['ls-tree', '--name-only', `${base}:${DATA}`])
    .toString()
    .split('\n')) {
    if (!f.endsWith('.json')) continue
    writeFileSync(
      join(dir, f),
      execFileSync('git', ['show', `${base}:${DATA}/${f}`], { maxBuffer: 1 << 29 }),
    )
  }
  baseRev = revizie(dir, false)
}
const name = basename(file, '.json')
const mine = (x) => x.includes(`[${name}]`) || !/^\[[a-z-]+\]/.test(x)
for (const e of nowRev.errors.filter(mine)) blocat.push(`prerevizie: ${e}`)
for (const w of nowRev.warnings.filter(mine))
  if (!baseRev.warnings.includes(w)) risc.push(`prerevizie: ${w}`)
info.push(...nowRev.notes.filter(mine).slice(0, 40))

const nivel = blocat.length ? 'blocat' : risc.length ? 'risc' : 'verde'
const dovezi = now
  ? Object.fromEntries(
      ['sourceId', 'dataset', 'url', 'sha256', 'fetchedAt', 'license']
        .filter((k) => now[k] !== undefined)
        .map((k) => [k, now[k]]),
    )
  : {}
console.log(JSON.stringify({ nivel, blocat, risc, info, dovezi }, null, 2))
