import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkPages, type PageBaseline } from './page-size'

const baseline = (): PageBaseline => ({
  reference: 'c38f3b1d0',
  targets: { dialog: 0.3 },
  goals: { vue: { dialog: { gzip: 39173, decision: '206' } } },
  columns: {
    vue: { dialog: { old: { min: 1, gzip: 26345 }, ceiling: { min: 1, gzip: 42186 } } },
    react: { dialog: { old: { min: 1, gzip: 30133 }, ceiling: { min: 1, gzip: 38845 } } },
  },
  accepted: [],
})

const run = (
  result: Record<string, Record<string, { min: number; gzip: number }>>,
  b = baseline(),
  save = false,
) => {
  const lines: string[] = []
  const log = console.log
  console.log = (line: string) => void lines.push(line)
  try {
    const failures = checkPages(result, b, { save })
    return { failures, lines, baseline: b }
  } finally {
    console.log = log
  }
}

test('a column with a goal reads against the goal, not the set target', () => {
  const { lines } = run({ vue: { dialog: { min: 1, gzip: 42186 } } })
  assert.match(lines[0]!, /goal 39173 B, decision 206, not met \(\+3013 B\)/)
  assert.doesNotMatch(lines[0]!, /target \+30%/)
})

test('a goal that is reached prints met', () => {
  const { lines } = run({ vue: { dialog: { min: 1, gzip: 39000 } } })
  assert.match(lines[0]!, /goal 39173 B, decision 206, met\)/)
})

test('a goal not met never fails; the ceiling does', () => {
  assert.deepEqual(run({ vue: { dialog: { min: 1, gzip: 42186 } } }).failures, [])
  assert.equal(run({ vue: { dialog: { min: 1, gzip: 42700 } } }).failures.length, 1)
})

test('a column without a goal keeps the set target', () => {
  const { lines } = run({ react: { dialog: { min: 1, gzip: 38845 } } })
  assert.match(lines[0]!, /target \+30%/)
})

test('saving lowers a ceiling and keeps the goals', () => {
  const { baseline: saved } = run({ vue: { dialog: { min: 1, gzip: 41000 } } }, baseline(), true)
  assert.equal(saved.columns.vue!.dialog!.ceiling.gzip, 41000)
  assert.deepEqual(saved.goals, baseline().goals)
})
