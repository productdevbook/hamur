import assert from 'node:assert/strict'
import { test } from 'node:test'
import { components, shard } from './ci'
import { stateSpaces } from './ssr-html-states'
import { failed, validateRender } from './ssr-html'

test('CI runs each complete component once, balancing by state count', () => {
  const ids = ['button', 'switch', 'separator', 'popover']
  assert.deepEqual(shard(ids, 0, 2), ['switch'])
  assert.deepEqual(shard(ids, 1, 2), ['popover', 'button', 'separator'])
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
