import assert from 'node:assert/strict'
import { test } from 'node:test'
import { intervalDays } from './paznic.mjs'

test('intervalul din cron', () => {
  assert.equal(intervalDays('13 5,12,18 * * *'), 1 / 3)
  assert.equal(intervalDays('23 7 * * 4'), 7)
  assert.equal(intervalDays('41 5 3,18 * *'), 15)
  assert.equal(intervalDays('29 6 20 * *'), 30)
  assert.equal(intervalDays('23 5 25 4,10 *'), 182.5)
})
