/**
 * The milestone tier as independent units (BN-636, 04 · Verification). `verify.ts --tier
 * milestone --plan` prints `milestoneUnits()`, `--unit <name>` runs one, `--merge <dir>` reads the
 * results with `mergeUnits`. Pure data and JSON: no browser, no git, nothing that needs
 * `node_modules`, so a machine that only plans and merges (`ns-sp.sh --milestone`) can run it.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export const TEST_ALL_KEEP =
  /^--changed |^(FAILED|UNHANDLED|COUNT|flaky|FEWER|MORE|EXIT|NO RERUN|RERUN|FAIL FAST) |\| (?:[^|]*\|){2} [1-9]\d* \||failed, see|no tests ran|^\d+ processes|^reused: /
const CANARY_KEEP = /\| (HOLE|error) \||^\s+(HOLE|error):/

/**
 * The lines a summary repeats for a step (BN-666): `MORE` rows are a count, not 40 lines that push
 * the line saying why the step failed (`FEWER`, `FAILED`) past the cut; `EXIT` lines always stay.
 */
export function summaryLines(kept: string[], limit = 40): string[] {
  const more = kept.filter((line) => line.startsWith('MORE '))
  const exits = kept.filter((line) => line.startsWith('EXIT '))
  const others = kept.filter((line) => !line.startsWith('MORE ') && !line.startsWith('EXIT '))
  const tail = more.length
    ? [`MORE: ${more.length} component rows above their baseline row (not a failure)`]
    : []
  const room = Math.max(0, limit - tail.length - exits.length - 1)
  const cut = others.length > room + 1 ? others.length - room : 0
  return [
    ...others.slice(0, cut ? room : others.length),
    ...(cut ? [`... ${cut} more lines in the log`] : []),
    ...tail,
    ...exits,
  ]
}

export interface MilestoneStep {
  name: string
  command: string[]
  /** The lines of the output the summary repeats. */
  keep: RegExp
  /** Its own showcase dev server, passed to the command as `--url`. */
  showcase?: boolean
}

/** The steps of the tier, run one after the other by `verify.ts --tier milestone` without units. */
export const MILESTONE_STEPS: MilestoneStep[] = [
  {
    name: 'test-all',
    command: ['bun', 'scripts/ui/test-all.ts', '--cold', '--save-baseline'],
    keep: TEST_ALL_KEEP,
  },
  { name: 'canary', command: ['bun', 'scripts/ui/canary.ts', '--all'], keep: CANARY_KEEP },
  {
    name: 'canary-neutral',
    command: ['bun', 'scripts/ui/canary.ts', '--all', '--neutral'],
    keep: CANARY_KEEP,
  },
  {
    name: 'showcase-check',
    command: ['bun', 'scripts/ui/showcase-check.ts'],
    keep: /FAIL|✗|error/i,
    showcase: true,
  },
  {
    name: 'showcase-ssr',
    command: ['bun', 'scripts/ui/showcase-check.ts', '--ssr'],
    keep: /FAIL|✗|error/i,
  },
  { name: 'perf-size', command: ['bun', 'scripts/ui/perf/index.ts', 'size'], keep: /over|grew|FAIL/i },
  {
    name: 'page-size',
    command: ['bun', 'scripts/ui/perf/page-size.ts', '--check'],
    keep: /OVER BUDGET|over budget/,
  },
  { name: 'pack-check', command: ['bun', 'scripts/ui/pack-check.ts'], keep: /FAIL|error/i },
]

export interface MilestoneUnit {
  name: string
  step: string
  command: string[]
  /** Environment of the command, on top of the run's. */
  env?: Record<string, string>
  /** Expected seconds of the command on one 8x16 instance (the budget of the instance's deadline). */
  seconds: number
}

export const FRAMEWORKS = ['react', 'vue', 'svelte', 'angular', 'solid', 'html']
/** Shards of `canary.ts --all` and `--all --neutral`: each `--shard i/n` is every n-th target. */
export const CANARY_SHARDS = { canary: 3, 'canary-neutral': 10 }

const stepOf = (name: string) => MILESTONE_STEPS.find((step) => step.name === name)!
const TEST_ALL = ['bun', 'scripts/ui/test-all.ts', '--cold']
// Two jsdom runs of the 14k-test suites at once run out of memory on 8x16 (`--jobs 1`).
const tests = (env: 'jsdom' | 'chromium', only: string) => [
  ...TEST_ALL,
  '--only',
  only,
  '--env',
  env,
  '--no-builds',
  ...(env === 'jsdom' ? ['--jobs', '1'] : []),
]
/** The checks `test-all` runs beside its suites (`BUILDS` rows with `check`), but the ui ones. */
const QUICK_CHECKS = 'docs,surface,agent-coverage,logic-budget,gen-parts,canary-targets'

/**
 * The units. Each is sized for about 20 minutes on one 8x16 instance; `seconds` is the unit's
 * measured command time in the run of 2026-11-24 (`docs/design/log/as-built/636.md`), the base of
 * the deadline `ns-sp.sh --milestone` gives its instance. The serial steps took, that day,
 * test-all 2561 s, parity 2103 s, canary 3135 s, canary-neutral over 9015 s (unfinished),
 * showcase-check 5820 s, showcase-ssr 3518 s, perf-size 807 s, pack-check 711 s.
 * The test-all units are next-verify.yml's jobs, one invocation each (jsdom with `--jobs 1`, as the
 * workflow runs its suites); the baseline is not saved (a unit runs part of the rows):
 * `test-all --save-baseline` is the main session's.
 */
export function milestoneUnits(): MilestoneUnit[] {
  const units: MilestoneUnit[] = [
    {
      name: 'test-all-builds',
      step: 'test-all',
      command: [
        ...TEST_ALL,
        '--builds-only',
        '--only',
        'core,dom,react-next,vue,svelte,solid,angular,web',
      ],
      seconds: 620,
    },
    {
      name: 'test-all-checks',
      step: 'test-all',
      command: [...TEST_ALL, '--only', `${QUICK_CHECKS},ui,ui-tests,docs-site,server-bundle`, '--jobs', '1'],
      seconds: 290,
    },
    {
      name: 'test-all-docs-site-mcp',
      step: 'test-all',
      command: [...TEST_ALL, '--only', 'docs-site-mcp', '--jobs', '1'],
      seconds: 400,
    },
    {
      name: 'test-all-jsdom-a',
      step: 'test-all',
      command: tests('jsdom', 'neutral-solid,neutral-svelte'),
      seconds: 640,
    },
    {
      name: 'test-all-jsdom-b',
      step: 'test-all',
      command: tests('jsdom', 'neutral-angular,react-next-upstream'),
      seconds: 380,
    },
    {
      name: 'test-all-jsdom-c',
      step: 'test-all',
      command: tests('jsdom', 'neutral-vue,vue,svelte,solid,angular,core,dom,neutral-web'),
      seconds: 530,
    },
    {
      name: 'test-all-chromium-neutral-solid',
      step: 'test-all',
      command: tests('chromium', 'neutral-solid'),
      seconds: 760,
    },
    {
      name: 'test-all-chromium-neutral-svelte',
      step: 'test-all',
      command: tests('chromium', 'neutral-svelte'),
      seconds: 480,
    },
    {
      name: 'test-all-chromium-angular',
      step: 'test-all',
      command: tests('chromium', 'neutral-angular,angular'),
      env: { BASE_UI_BROWSER_SLOTS: '1' },
      seconds: 710,
    },
    {
      name: 'test-all-chromium-react-next-upstream',
      step: 'test-all',
      command: tests('chromium', 'react-next-upstream'),
      seconds: 250,
    },
    {
      name: 'test-all-chromium-vue-svelte-solid',
      step: 'test-all',
      command: tests('chromium', 'neutral-vue,vue,svelte,solid,web,neutral-web,dom'),
      seconds: 550,
    },
  ]
  const shards = {
    canary: [1420, 1380, 1080],
    'canary-neutral': [1540, 1230, 1120, 1170, 1250, 970, 1100, 1450, 1020, 1190],
  }
  for (const step of ['canary', 'canary-neutral'] as const) {
    const count = CANARY_SHARDS[step]
    for (let i = 1; i <= count; i++)
      units.push({
        name: `${step}-${i}-of-${count}`,
        step,
        command: [...stepOf(step).command, '--shard', `${i}/${count}`],
        seconds: shards[step][i - 1],
      })
  }
  const showcase = {
    'showcase-check': [1250, 1370, 1280, 1380, 1300, 1300],
    'showcase-ssr': [810, 770, 780, 830, 690, 800],
  }
  for (const step of ['showcase-check', 'showcase-ssr'] as const)
    FRAMEWORKS.forEach((framework, i) =>
      units.push({
        name: `${step}-${framework}`,
        step,
        command: [...stepOf(step).command, '--frameworks', framework],
        seconds: showcase[step][i],
      }),
    )
  units.push(
    { name: 'perf-size', step: 'perf-size', command: stepOf('perf-size').command, seconds: 1050 },
    { name: 'page-size', step: 'page-size', command: stepOf('page-size').command, seconds: 120 },
    { name: 'pack-check', step: 'pack-check', command: stepOf('pack-check').command, seconds: 740 },
  )
  return units
}

export interface UnitResult {
  name: string
  step: string
  status: 'passed' | 'failed' | 'not run'
  code?: number
  seconds: number
  kept: string[]
  log?: string
  /** Why a unit has no result (the instance died, was not started, hit its deadline). */
  reason?: string
}

export interface MergedStep {
  step: string
  status: 'passed' | 'failed' | 'not run'
  units: number
  passed: number
  failed: number
  missing: number
  /** The longest unit, and the sum of the units (instance seconds). */
  longest: number
  total: number
}

export interface Merged {
  steps: MergedStep[]
  results: UnitResult[]
  ok: boolean
}

/**
 * The tier's result from the units' results (a missing one is `not run`, never `passed`): a step
 * passes when every unit of the plan passed, fails when one failed, else is `not run`.
 */
export function mergeUnits(
  units: readonly { name: string; step: string }[],
  found: ReadonlyMap<string, UnitResult>,
  reasons: ReadonlyMap<string, string> = new Map(),
): Merged {
  const results: UnitResult[] = units.map(
    (u) =>
      found.get(u.name) ?? {
        name: u.name,
        step: u.step,
        status: 'not run',
        seconds: 0,
        kept: [],
        reason: reasons.get(u.name) ?? 'no result file',
      },
  )
  const steps: MergedStep[] = []
  for (const step of new Set(units.map((u) => u.step))) {
    const own = results.filter((r) => r.step === step)
    const failed = own.filter((r) => r.status === 'failed').length
    const missing = own.filter((r) => r.status === 'not run').length
    steps.push({
      step,
      status: failed ? 'failed' : missing ? 'not run' : 'passed',
      units: own.length,
      passed: own.length - failed - missing,
      failed,
      missing,
      longest: Math.max(...own.map((r) => r.seconds)),
      total: own.reduce((sum, r) => sum + r.seconds, 0),
    })
  }
  return { steps, results, ok: steps.every((s) => s.status === 'passed') }
}

/** Reads the results `verify.ts --unit` wrote (`<name>.json`) and the reasons `ns-sp.sh` left (`<name>.reason`). */
export function readUnits(dir: string, units: readonly { name: string; step: string }[]) {
  const found = new Map<string, UnitResult>()
  const reasons = new Map<string, string>()
  for (const { name } of units) {
    const file = resolve(dir, `${name}.json`)
    if (existsSync(file)) {
      try {
        found.set(name, JSON.parse(readFileSync(file, 'utf8')) as UnitResult)
      } catch (error) {
        reasons.set(name, `unreadable result: ${error}`)
      }
    }
    const reason = resolve(dir, `${name}.reason`)
    if (!found.has(name) && existsSync(reason) && !reasons.has(name))
      reasons.set(name, readFileSync(reason, 'utf8').trim())
  }
  return { found, reasons }
}

/** The table `--merge` prints, and the lines of every unit that failed or has no result. */
export function mergeTable(merged: Merged): string[] {
  const lines = [
    '| Step | Result | Units | Longest unit (s) | Unit seconds |',
    '| --- | --- | --- | --- | --- |',
  ]
  for (const s of merged.steps) {
    const what =
      s.status === 'passed'
        ? 'passed'
        : s.status === 'failed'
          ? `FAILED (${s.failed} of ${s.units} units${s.missing ? `, ${s.missing} not run` : ''})`
          : `not run (${s.missing} of ${s.units} units)`
    lines.push(`| ${s.step} | ${what} | ${s.units} | ${s.longest} | ${s.total} |`)
  }
  const bad = merged.results.filter((r) => r.status !== 'passed')
  if (bad.length) lines.push('')
  for (const r of bad) {
    lines.push(
      r.status === 'failed'
        ? `${r.name}: FAILED (exit ${r.code})${r.reason ? `, ${r.reason}` : ''}, ${r.seconds}s, ${r.log ?? 'no log'}`
        : `${r.name}: not run, ${r.reason ?? 'no result'}`,
    )
    for (const line of summaryLines(r.kept)) lines.push(`  ${line}`)
  }
  return lines
}
