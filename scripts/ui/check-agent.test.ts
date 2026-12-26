import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coverage, hasReason, checkAgent, primitiveExports } from './check-agent'

test('all public components and child primitives have an agent policy', () => {
  assert.deepEqual(checkAgent(), [])
})
test('new and retired exports both fail coverage', () => {
  const source =
    "export const widgetPrimitive = {}\nexport { item as widgetItemPrimitive } from './item'"
  assert.deepEqual(coverage('fixture', primitiveExports(source), ['widget', 'gone']), [
    'fixture missing policy: widgetItem',
    'fixture stale policy: gone',
  ])
})

test('placeholders never justify a missing action', () => {
  assert.equal(hasReason(' None yet '), false)
  assert.equal(hasReason(' '), false)
  assert.equal(hasReason('Displays state.'), true)
})
