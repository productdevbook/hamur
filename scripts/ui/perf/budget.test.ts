import assert from 'node:assert/strict'
import { test } from 'node:test'
import { check, combine, limit, lower, type Budget, type Measured } from './budget'

const budget = (): Budget => ({
  tolerance: { timing: 0.2, keypress: 0.5, heap: 0.1, heapFloorMiB: 0.1 },
  values: {
    svelte: {
      'mount.commit': { old: 1.7, ceiling: 2, owner: 'BN-581' },
      'switches.nodes': { old: 10, ceiling: 12, owner: 'BN-581' },
      'menu.heapGrowth': { old: 1, ceiling: 0.2, owner: 'BN-581' },
    },
  },
  accepted: [],
})
const steady = { 'mount.commit': 2, 'switches.nodes': 12, 'menu.heapGrowth': 0.2 }
const at = (values: Record<string, number>): Measured => ({ svelte: { ...steady, ...values } })

test('a ratio passes inside the tolerance and fails above it', () => {
  assert.deepEqual(check(budget(), at({ 'mount.commit': 2.4 })), [])
  assert.equal(check(budget(), at({ 'mount.commit': 2.41 })).length, 1)
})

test('the keypress has its own tolerance', () => {
  const b = budget()
  b.values.svelte['menu.keypress'] = { old: 1, ceiling: 1, owner: 'BN-583' }
  assert.equal(limit(b, 'menu.keypress', 1), 1.5)
})

test('nodes fail on any rise', () => {
  assert.deepEqual(check(budget(), at({ 'switches.nodes': 12 })), [])
  assert.equal(check(budget(), at({ 'switches.nodes': 13 })).length, 1)
})

test('a heap value near zero gets the absolute floor', () => {
  assert.ok(Math.abs(limit(budget(), 'menu.heapGrowth', 0.2) - 0.3) < 1e-9)
})

test('a budgeted value that was not measured fails', () => {
  assert.equal(check(budget(), { svelte: {} }).length, 3)
})

test('a partial run skips the values it has none for and says which', () => {
  const skipped: string[] = []
  assert.deepEqual(check(budget(), { svelte: { 'mount.commit': 2 } }, skipped), [])
  assert.deepEqual(skipped, ['svelte switches.nodes', 'svelte menu.heapGrowth'])
  assert.equal(check(budget(), { svelte: { 'mount.commit': 3 } }, []).length, 1)
})

test('lower never raises without a decision', () => {
  const b = budget()
  lower(b, at({ 'mount.commit': 1.5, 'switches.nodes': 14 }))
  assert.equal(b.values.svelte['mount.commit'].ceiling, 1.5)
  assert.equal(b.values.svelte['switches.nodes'].ceiling, 12)
  assert.deepEqual(b.accepted, [])
})

test('lower with the old run rewrites old values', () => {
  const b = budget()
  const changes = lower(b, at({}), undefined, { svelte: { 'mount.commit': 1.9 } })
  assert.equal(b.values.svelte['mount.commit'].old, 1.9)
  assert.deepEqual(changes, ['svelte mount.commit: old 1.7 -> 1.9'])
})

test('lower with a decision raises and records it', () => {
  const b = budget()
  lower(b, at({ 'switches.nodes': 14 }), '90')
  assert.equal(b.values.svelte['switches.nodes'].ceiling, 14)
  assert.deepEqual(b.accepted, [
    { decision: '90', value: 'svelte/switches.nodes', from: 12, to: 14 },
  ])
})

test('combine takes the median of the runs', () => {
  const both = combine([at({ 'mount.commit': 2 }), at({ 'mount.commit': 3 })])
  assert.equal(both.svelte['mount.commit'], 2.5)
})
