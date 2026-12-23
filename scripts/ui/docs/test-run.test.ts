import assert from 'node:assert/strict'
import { test } from 'node:test'
import { describe, testRunOf, type ApiJob, type Workflow } from './test-run'

const workflow: Workflow = {
  jobs: {
    verify: {
      strategy: {
        matrix: {
          include: [
            { name: 1, chromium: 'neutral-solid' },
            { name: 2, jsdom: 'vue,svelte,solid,angular' },
            { name: 3, checks: 'docs-site-mcp', scripts: true },
          ],
        },
      },
    },
  },
}
const job = (name: string, from: string, to: string, conclusion = 'success'): ApiJob => ({
  id: 1,
  name,
  conclusion,
  started_at: `2026-12-23T11:${from}Z`,
  completed_at: `2026-12-23T11:${to}Z`,
})

test('a job is named by what the workflow gives it to do', () => {
  assert.deepEqual(describe('verify (1)', workflow), ['Solid', 'Tests in Chromium: Solid'])
  assert.equal(describe('verify (2)', workflow)[0], 'Vue, 3 more')
  assert.equal(describe('verify (3)', workflow)[0], 'Lint')
  assert.equal(describe('showcase ssr (solid,html)', workflow)[0], 'SSR Solid, Web')
  assert.throws(() => describe('verify (4)', workflow), /no name for the job/)
})

test('a run has its own counts, times and results', () => {
  const run = testRunOf(
    { id: 7, created_at: '2026-12-23T11:00:00Z' },
    [
      job('verify (1)', '02:00', '05:00'),
      job('gate', '01:00', '01:10'),
      job('nuxt', '02:00', '03:00', 'failure'),
      job('site size', '01:10', '01:10', 'skipped'),
    ],
    [
      '| neutral-solid/chromium | 10 | 1 | 0 |\n| solid/jsdom | 5 | 0 | 0 |',
      '| dom/chromium | 2 | 0 | 0 |\n| core/build | 1 | 0 | 0 |',
    ],
    workflow,
  )
  assert.equal(run.passed.solid, 15)
  assert.equal(run.passed.core, 2)
  assert.equal(run.chromium, 12)
  assert.equal(run.failed, 1)
  assert.equal(run.seconds, 240)
  assert.deepEqual(
    run.jobs.map(({ name, start, seconds, passed }) => [name, start, seconds, passed]),
    [
      ['gate', 0, 10, true],
      ['verify (1)', 60, 180, true],
      ['nuxt', 60, 60, false],
    ],
  )
})
