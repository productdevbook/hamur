import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseGroups } from './groups'

test('no groups is every group and every column', () => {
  const plan = parseGroups(undefined)
  assert.equal(plan.partial, false)
  assert.ok(plan.timing.includes('navigate') && plan.timing.includes('mount'))
  assert.ok(plan.memory.includes('switches') && plan.memory.includes('menu'))
  assert.equal(plan.frameworks.length, 6)
})

test('groups pick their timings and memory fixtures', () => {
  const plan = parseGroups('switches,menu-keys,popup:menu,memory:menu')
  assert.deepEqual(plan.timing, ['mount', 'menu', 'navigate', 'toggle', 'toggle20', 'toggle100'])
  assert.deepEqual(plan.memory, ['menu'])
  assert.equal(plan.partial, true)
})

test('memory alone is every fixture and no timing', () => {
  const plan = parseGroups('memory')
  assert.deepEqual(plan.timing, [])
  assert.ok(plan.memory.length > 2)
})

test('columns add upstream React when something is timed', () => {
  assert.deepEqual(parseGroups('menu-keys', 'svelte').frameworks, ['react-upstream', 'svelte'])
  assert.deepEqual(parseGroups('memory:menu', 'svelte').frameworks, ['svelte'])
})

test('an unknown group or column throws', () => {
  assert.throws(() => parseGroups('popup:nope'), /Unknown group/)
  assert.throws(() => parseGroups('nothing'), /Unknown group/)
  assert.throws(() => parseGroups('menu-keys', 'ember'), /Unknown column/)
})
