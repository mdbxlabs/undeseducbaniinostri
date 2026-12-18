// Teste pentru clasificarea riscului, pe instantanee sintetice într-un depozit git temporar.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'

const SCRIPT = resolve('tools/revizie/clasifica.mjs')
const FILE = 'apps/web/src/data/x.json'
const rows = (n) => Array.from({ length: n }, (_, i) => [`cod${i}`, String(i)])

function clasifica(prev, now) {
  const dir = mkdtempSync(join(tmpdir(), 'clasifica-'))
  const git = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'pipe' })
  git('init', '-q', '-b', 'main')
  git('config', 'user.email', 't@t')
  git('config', 'user.name', 't')
  mkdirSync(join(dir, 'apps/web/src/data'), { recursive: true })
  writeFileSync(join(dir, 'README'), 'x')
  cpSync(resolve('tools/revizie'), join(dir, 'tools/revizie'), { recursive: true })
  if (prev) writeFileSync(join(dir, FILE), JSON.stringify(prev))
  git('add', '-A')
  git('commit', '-q', '-m', 'baza')
  writeFileSync(join(dir, FILE), JSON.stringify(now))
  const out = execFileSync('node', [SCRIPT, FILE, '--base', 'HEAD'], { cwd: dir }).toString()
  return JSON.parse(out)
}

const baza = { sourceId: 'x', url: 'https://x.gov.ro', fetchedAt: '2026-12-01', rows: rows(100) }

test('un câmp de sus adăugat nu e risc', () => {
  const c = clasifica(baza, { ...baza, fetchedAt: '2026-12-02', fetches: [] })
  assert.equal(c.nivel, 'verde')
})

test('un câmp de sus dispărut e risc', () => {
  const { url, ...faraUrl } = baza
  const c = clasifica(baza, { ...faraUrl, fetchedAt: '2026-12-02' })
  assert.equal(c.nivel, 'risc')
})

test('prima publicare a unui fișier nu e risc', () => {
  assert.equal(clasifica(null, baza).nivel, 'verde')
})

test('o scădere de peste 50% a rândurilor blochează', () => {
  assert.equal(clasifica(baza, { ...baza, rows: rows(40) }).nivel, 'blocat')
})
