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

import { effectivePrice } from '../src/utils/outsideSale.js'

test('effectivePrice uses the app price when the field is left blank', () => {
  assert.equal(effectivePrice('', 12.03), 12.03)
  assert.equal(effectivePrice('   ', 12.03), 12.03)
})

test('effectivePrice uses a typed price, and null for an invalid one', () => {
  assert.equal(effectivePrice('15,5', 12.03), 15.5)
  assert.equal(effectivePrice('-1', 12.03), null)
})

import { stepperBlock } from '../src/utils/outsideSale.js'

test('stepperBlock says why each quantity button is blocked', () => {
  assert.deepEqual(stepperBlock(1, 1), { decrease: 'minimum', increase: 'stock' })
  assert.deepEqual(stepperBlock(2, 3), { decrease: null, increase: null })
  assert.deepEqual(stepperBlock(3, 3), { decrease: null, increase: 'stock' })
})
