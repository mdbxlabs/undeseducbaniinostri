import assert from 'node:assert/strict'
import { test } from 'node:test'
import { verifica } from './verifica-diff.mjs'

const ok = ['etl/src/udbn_etl/verificare/eurostat.py', 'etl/tests/test_verificare.py']
const patchOk = '+++ b/x\n-    ("cofog", "x")\n+    ("cofog99", "x")\n'

test('o corecție obișnuită în ETL trece', () => {
  assert.deepEqual(verifica(ok, patchOk), [])
})

test('o corecție goală e refuzată', () => {
  assert.deepEqual(verifica([], ''), ['nicio schimbare'])
})

test('workflow-urile, infrastructura și instrucțiunile agenților sunt interzise', () => {
  for (const f of [
    '.github/workflows/ci.yml',
    'infra/runner-ro/setup.sh',
    '.claude/skills/x',
    'AGENTS.md',
  ]) {
    assert.equal(verifica([f], patchOk).length, 1, f)
  }
})

test('verifiedAt, verifiedBy, /aproba și trecerea în activ sunt refuzate', () => {
  const sablon = (l) => `+++ b/x\n${l}\n`
  assert.equal(verifica(ok, sablon('+      "verifiedAt": "2026-12-18",')).length, 1)
  assert.equal(verifica(ok, sablon('-      "verifiedBy": "om",')).length, 1)
  assert.equal(verifica(ok, sablon('+/aproba')).length, 1)
  assert.equal(verifica(ok, sablon('+    "status": "activ",')).length, 1)
})

test('antetul +++ nu e socotit linie schimbată și căile suspecte sunt refuzate', () => {
  assert.deepEqual(verifica(ok, '+++ b/etl/x.py\n'), [])
  assert.equal(verifica(['../x'], patchOk).length, 1)
})

test('prea multe fișiere sunt refuzate', () => {
  const multe = Array.from({ length: 13 }, (_, i) => `etl/f${i}.py`)
  assert.equal(verifica(multe, patchOk).length, 1)
})
