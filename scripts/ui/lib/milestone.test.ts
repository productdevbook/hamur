import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { canaryAdapters, canaryJobs, shardOf } from '../canary'
import {
  CANARY_SHARDS,
  FRAMEWORKS,
  MILESTONE_STEPS,
  TEST_ALL_KEEP,
  mergeTable,
  mergeUnits,
  milestoneUnits,
  readUnits,
  summaryLines,
  type MilestoneUnit,
  type UnitResult,
} from './milestone'

const ROOT = resolve(import.meta.dirname, '../../..')
const source = (file: string) => readFileSync(resolve(ROOT, file), 'utf8')
const units = milestoneUnits()
const of = (step: string) => units.filter((u) => u.step === step)
const flagValue = (unit: MilestoneUnit, name: string) => {
  const i = unit.command.indexOf(name)
  return i === -1 ? undefined : unit.command[i + 1]
}

test('every step has units, names are unique and each unit is sized for one instance', () => {
  assert.equal(new Set(units.map((u) => u.name)).size, units.length)
  for (const step of MILESTONE_STEPS) assert.ok(of(step.name).length > 0, `${step.name} has units`)
  for (const u of units) {
    assert.ok(
      MILESTONE_STEPS.some((s) => s.name === u.step),
      `${u.name}: a known step`,
    )
    assert.ok(/^[a-z0-9-]+$/.test(u.name), `${u.name}: a name safe in a shell and a file name`)
    assert.ok(u.seconds > 0 && u.seconds <= 1800, `${u.name}: ${u.seconds}s is within 30 minutes`)
  }
})

for (const neutral of [false, true]) {
  const step = neutral ? 'canary-neutral' : 'canary'
  test(`the shards of ${step} together are the --all target list, each target once`, () => {
    const adapters = canaryAdapters(undefined, neutral)
    assert.equal(adapters.includes('react-next'), !neutral)
    const all = canaryJobs(adapters, undefined, neutral).map((j) => `${j.adapter}/${j.component}`)
    const shards = of(step).map((u) => {
      const [i, n] = flagValue(u, '--shard')!.split('/').map(Number)
      assert.equal(n, CANARY_SHARDS[step])
      assert.ok(u.command.includes('--all'))
      assert.equal(u.command.includes('--neutral'), neutral)
      return { i, jobs: shardOf(canaryJobs(adapters, undefined, neutral), i, n) }
    })
    assert.equal(shards.length, CANARY_SHARDS[step])
    const covered = shards.flatMap((s) => s.jobs.map((j) => `${j.adapter}/${j.component}`))
    assert.equal(covered.length, all.length)
    const got = new Set(covered)
    assert.equal(got.size, all.length)
    for (const target of all) assert.ok(got.has(target), `${target} is in a shard`)
    assert.ok(all.length > 100)
  })
}

test('the showcase units cover every framework the check has, in both modes', () => {
  const block = /const frameworks = \[([\s\S]*?)\] as const/.exec(
    source('scripts/ui/showcase-check.ts'),
  )![1]
  const names = [...block.matchAll(/\['(\w+)', '\w+'\]/g)].map((m) => m[1])
  assert.deepEqual(names, FRAMEWORKS)
  for (const step of ['showcase-check', 'showcase-ssr'])
    assert.deepEqual(
      of(step).map((u) => flagValue(u, '--frameworks')),
      names,
    )
  assert.ok(MILESTONE_STEPS.find((s) => s.name === 'showcase-check')!.showcase)
  assert.ok(of('showcase-ssr').every((u) => u.command.includes('--ssr')))
})

test('the test-all units run every suite in every env it supports and every build and check row', () => {
  const text = source('scripts/ui/test-all.ts')
  const suites = [...text.matchAll(/name: '([\w-]+)',\s*projects: \[/g)].map((m) => {
    const chunk = text.slice(m.index, text.indexOf("name: '", m.index + 10))
    const envs = /\benvs: \[([^\]]*)\]/.exec(chunk)
    return {
      name: m[1],
      envs: envs ? [...envs[1].matchAll(/'(\w+)'/g)].map((e) => e[1]) : ['jsdom', 'chromium'],
    }
  })
  assert.ok(suites.length >= 11, `found ${suites.length} suites`)
  const runs = of('test-all').filter((u) => u.command.includes('--env'))
  for (const { name, envs } of suites)
    for (const env of envs) {
      const hits = runs.filter(
        (u) => flagValue(u, '--env') === env && flagValue(u, '--only')!.split(',').includes(name),
      )
      assert.equal(hits.length, 1, `${name}/${env} runs in one unit`)
    }
  for (const u of runs) {
    const names = suites.map((s) => s.name)
    for (const only of flagValue(u, '--only')!.split(','))
      assert.ok(names.includes(only), `${u.name}: ${only} is a suite`)
  }

  const from = text.indexOf('const BUILDS: Record')
  const builds = text.slice(from, text.indexOf('\n}\n', from))
  const starts = [...builds.matchAll(/^ {2}(?:'([\w-]+)'|(\w[\w-]*)): \{/gm)]
  const rows = starts.map((m, i) => {
    const entry = builds.slice(m.index, starts[i + 1]?.index)
    return { name: m[1] ?? m[2], check: /check: true/.test(entry), optIn: /optIn:/.test(entry) }
  })
  assert.ok(rows.length >= 15, `found ${rows.length} build rows`)
  const buildUnits = of('test-all').filter((u) => u.command.includes('--builds-only'))
  const checkUnits = of('test-all').filter(
    (u) => !u.command.includes('--env') && !u.command.includes('--builds-only'),
  )
  for (const row of rows.filter((r) => !r.optIn)) {
    const where = row.check ? checkUnits : buildUnits
    const hits = where.filter((u) => flagValue(u, '--only')!.split(',').includes(row.name))
    assert.equal(hits.length, 1, `${row.name} runs in one unit`)
  }
  for (const u of [...buildUnits, ...checkUnits])
    for (const only of flagValue(u, '--only')!.split(','))
      assert.ok(
        rows.some((r) => r.name === only),
        `${u.name}: ${only} is a row`,
      )
  for (const u of of('test-all')) {
    assert.ok(u.command.includes('--cold'))
    assert.ok(!u.command.includes('--save-baseline'))
  }
})

const result = (
  u: { name: string; step: string },
  status: UnitResult['status'] = 'passed',
): UnitResult => ({
  ...u,
  status,
  code: status === 'passed' ? 0 : 1,
  seconds: 10,
  kept: status === 'passed' ? [] : [`| ${u.name} | error |`],
})
const passing = () => new Map(units.map((u) => [u.name, result(u)]))

test('merge: every unit passed is a pass', () => {
  const merged = mergeUnits(units, passing())
  assert.equal(merged.ok, true)
  assert.ok(merged.steps.every((s) => s.status === 'passed'))
  assert.deepEqual(
    merged.steps.map((s) => s.step),
    MILESTONE_STEPS.map((s) => s.name),
  )
})

test('merge: a unit with no result is not run, never passed, and the tier fails', () => {
  const found = passing()
  found.delete('canary-neutral-4-of-10')
  const merged = mergeUnits(
    units,
    found,
    new Map([['canary-neutral-4-of-10', 'the instance died']]),
  )
  const step = merged.steps.find((s) => s.step === 'canary-neutral')!
  assert.equal(step.status, 'not run')
  assert.equal(step.missing, 1)
  assert.equal(merged.ok, false)
  assert.ok(
    mergeTable(merged).some((line) =>
      line.includes('canary-neutral-4-of-10: not run, the instance died'),
    ),
  )
})

test('merge: one failed unit fails its step and only that step', () => {
  const found = passing()
  found.set(
    'showcase-ssr-vue',
    result(
      units.find((u) => u.name === 'showcase-ssr-vue')!,
      'failed',
    ),
  )
  const merged = mergeUnits(units, found)
  assert.deepEqual(
    merged.steps.filter((s) => s.status !== 'passed').map((s) => [s.step, s.status, s.failed]),
    [['showcase-ssr', 'failed', 1]],
  )
  assert.equal(merged.ok, false)
  const lines = mergeTable(merged)
  assert.ok(lines.some((l) => l.includes('showcase-ssr-vue: FAILED (exit 1)')))
})

test('merge: a failed unit and a missing one in a step is failed, and the table says both', () => {
  const found = passing()
  found.delete('canary-3-of-3')
  found.set(
    'canary-2-of-3',
    result(
      units.find((u) => u.name === 'canary-2-of-3')!,
      'failed',
    ),
  )
  const merged = mergeUnits(units, found)
  const step = merged.steps.find((s) => s.step === 'canary')!
  assert.equal(step.status, 'failed')
  assert.ok(
    mergeTable(merged).some((l) => l.startsWith('| canary | FAILED (1 of 3 units, 1 not run)')),
  )
})

const verify = (...args: string[]) =>
  spawnSync('bun', ['scripts/ui/verify.ts', '--tier', 'milestone', ...args], {
    cwd: ROOT,
    encoding: 'utf8',
  })

test('verify --plan prints the units as JSON, without a test run', () => {
  const run = verify('--plan')
  assert.equal(run.status, 0, run.stderr)
  const plan = JSON.parse(run.stdout) as {
    units: { name: string; step: string; command: string; seconds: number }[]
  }
  assert.deepEqual(
    plan.units.map((u) => u.name),
    units.map((u) => u.name),
  )
  for (const u of plan.units)
    assert.ok(
      u.command.startsWith('bun ') || u.command.includes('=bun') || /^\w+=\w+ bun /.test(u.command),
    )
})

test('verify --merge reads the unit files and exits 1 until every unit has a passing one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'milestone-units-'))
  const empty = verify('--merge', dir)
  assert.equal(empty.status, 1)
  assert.match(empty.stdout, /\| test-all \| not run \(10 of 10 units\)/)
  for (const u of units) writeFileSync(join(dir, `${u.name}.json`), JSON.stringify(result(u)))
  writeFileSync(join(dir, 'pack-check.reason'), 'stale reason')
  const ok = verify('--merge', dir)
  assert.equal(ok.status, 0, ok.stdout)
  assert.doesNotMatch(ok.stdout, /not run|FAILED/)
  writeFileSync(
    join(dir, 'pack-check.json'),
    JSON.stringify(
      result(
        units.find((u) => u.name === 'pack-check')!,
        'failed',
      ),
    ),
  )
  const failed = verify('--merge', dir)
  assert.equal(failed.status, 1)
  assert.match(failed.stdout, /\| pack-check \| FAILED \(1 of 1 units\)/)
  const { found, reasons } = readUnits(dir, units)
  assert.equal(found.size, units.length)
  assert.equal(reasons.size, 0)
})

test("verify's summary keeps the line that names why test-all exits 1 (BN-666)", () => {
  assert.match('EXIT 1: vue/jsdom: no report (killed by SIGKILL), see x/output.log', TEST_ALL_KEEP)
  assert.match('EXIT 1: svelte/jsdom: a suite failed outside any test', TEST_ALL_KEEP)
  assert.match('MORE button in dom (jsdom): 12 passed, the row has 10', TEST_ALL_KEEP)
})

test('summaryLines counts MORE rows and keeps the lines that say why a step failed', () => {
  const kept = [
    ...Array.from({ length: 60 }, (_, i) => `MORE c${i} in dom (jsdom): 2 passed, the row has 1`),
    'FEWER x in dom (jsdom): 1 passed, the row has 2',
    'EXIT 1: a component has fewer passed tests than its row (FEWER lines)',
  ]
  const lines = summaryLines(kept)
  assert.equal(lines.length, 3)
  assert.match(lines[0], /^FEWER x/)
  assert.match(lines[1], /^MORE: 60 /)
  assert.match(lines[2], /^EXIT 1: /)
  const many = Array.from({ length: 90 }, (_, i) => `FAILED s${i}`)
  const cut = summaryLines([...many, 'EXIT 1: a'])
  assert.equal(cut.length, 40)
  assert.equal(cut.at(-1), 'EXIT 1: a')
})
