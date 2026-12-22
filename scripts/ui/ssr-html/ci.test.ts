import assert from 'node:assert/strict'
import { test } from 'node:test'
import { components, shard, ungated } from './ci'
import { stateSpaces } from './ssr-html-states'
import { failed, validateRender } from './ssr-html'

test('each SSR component is gated or has one reason for being outside the gate', () => {
  assert.deepEqual([...components, ...Object.keys(ungated)].sort(), Object.keys(stateSpaces).sort())
  for (const [id, reason] of Object.entries(ungated)) assert.ok(reason.trim(), id)
})

test('shards assign the largest remaining component to the lightest group', () => {
  const sizes: Record<string, number> = { small: 2, large: 8, tiny: 1, medium: 5 }
  const ids = Object.keys(sizes)
  const sizeOf = (id: string) => sizes[id]
  assert.deepEqual(shard(ids, 0, 2, sizeOf), ['large'])
  assert.deepEqual(shard(ids, 1, 2, sizeOf), ['medium', 'small', 'tiny'])
})

test('CI runs each complete component once', () => {
  const all = Array.from({ length: 3 }, (_, index) => shard(components, index, 3)).flat()
  assert.deepEqual(all.sort(), [...new Set(components)].sort())
  const idsInAll = Object.keys(stateSpaces)
  assert.deepEqual(shard(idsInAll, 0, 1).sort(), idsInAll.sort())
})

test('an invalid or empty shard cannot pass', () => {
  assert.throws(() => shard(['unknown-component'], 0, 1), /unknown-component/)
  for (const [index, count] of [[-1, 1], [1, 1], [0, 0], [0, 2], [0.5, 1], [0, NaN]]) {
    assert.throws(() => shard(['switch'], index, count))
  }
})

test('an empty HTML string and no messages are valid, missing output is not', () => {
  const job = { component: 'switch', states: [{ name: 'on', props: {} }] }
  const html = { on: '' }
  const hydration = { on: [] }
  validateRender('vue', job, { html, hydration })
  assert.throws(() => validateRender('vue', job, { html: {}, hydration }), /vue.*switch.*on/)
  assert.throws(() => validateRender('vue', job, { html, hydration: {} }), /vue.*switch.*on/)
})

test('each parity failure fails CI and the single component command', () => {
  const clean = { differences: [], mismatches: [], stale: [] }
  assert.equal(failed(clean), false)
  for (const key of ['differences', 'mismatches', 'stale']) {
    assert.equal(failed({ ...clean, [key]: ['failure'] }), true)
  }
})
