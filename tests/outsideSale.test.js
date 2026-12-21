import assert from 'node:assert/strict'
import { test } from 'node:test'
import { clampQuantity } from '../src/utils/outsideSale.js'

test('clampQuantity keeps a typed number inside 1..max', () => {
  assert.equal(clampQuantity('3', 10), 3)
  assert.equal(clampQuantity('13', 10), 10)
  assert.equal(clampQuantity('0', 10), 1)
})

test('clampQuantity returns null for an empty or non-numeric draft', () => {
  assert.equal(clampQuantity('', 10), null)
  assert.equal(clampQuantity('abc', 10), null)
})
