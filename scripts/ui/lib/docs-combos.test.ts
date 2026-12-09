import assert from 'node:assert/strict'
import { test } from 'node:test'
import { docsCombos } from './docs-combos'

test('the default keeps the full page at 1440 dark and the narrow layout at 390 light', () => {
  assert.deepEqual(docsCombos([1440, 1024, 390], false), [
    [1440, 'dark'],
    [390, 'light'],
  ])
})

test('--all takes every width in both themes', () => {
  const all = docsCombos([1440, 1024, 390], true)
  assert.equal(all.length, 6)
  assert.deepEqual(
    all.filter(([width]) => width === 1024).map(([, theme]) => theme),
    ['dark', 'light'],
  )
})
