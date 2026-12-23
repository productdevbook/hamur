import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderFrameworks } from './ssr-html'

test('at most three frameworks render together and each runs once', async () => {
  const started: string[] = []
  let active = 0
  let peak = 0
  await renderFrameworks(['vue', 'angular', 'solid', 'web', 'vue'], async (framework) => {
    started.push(framework)
    peak = Math.max(peak, ++active)
    await Promise.resolve()
    active--
  })
  assert.equal(peak, 3)
  assert.deepEqual(started, ['vue', 'angular', 'solid', 'web'])
})

test('a failed render waits for the other workers before cleanup', async () => {
  const finished: string[] = []
  const renders = renderFrameworks(['vue', 'angular', 'solid'], async (framework) => {
    if (framework === 'vue') throw new Error('render failed')
    await new Promise<void>((resolve) => setImmediate(resolve))
    finished.push(framework)
  })
  await assert.rejects(renders, /render failed/)
  assert.deepEqual(new Set(finished), new Set(['angular', 'solid']))
})
