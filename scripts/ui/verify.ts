/**
 * The checks the main session runs, in three tiers (04 · Verification, BN-347).
 *
 *   bun scripts/ui/verify.ts [--tier change|push|milestone] [--since <ref>] [--steps <name,...>] [--dry-run]
 *
 * `--tier change` (the default; after a merge, per change), budget 10 min. Groups run one after
 * the other; the steps of one group run side by side:
 *   1. `oxlint` and `oxfmt` over the UI packages and tests, `ngc angular` (`ngc -p
 *      packages/ui-angular/tsconfig.json --noEmit`, BN-682), `logic-budget` (`bun scripts/ui/logic-budget.ts`) and `docs/check` (`bun scripts/ui/docs/gen.ts
 *      --check`): seconds each, so a change that breaks them stops before anything long runs.
 *   2. `builds` (`test-all --changed <ref> --builds-only`: the touched packages, skipped on an
 *      unchanged input hash, BN-343) beside `test-all` (`test-all --changed <ref> --no-builds
 *      --env-dedupe`: a file in one env only when `scripts/ui/reports/test-env-manifest.json` says the other
 *      passes the same titles or fewer, BN-350; push and milestone run both envs; and with
 *      the result reuse's hits, BN-351, BN-709; push and milestone reuse nothing).
 *      Only `test-all` uses a browser.
 *   3. The canary, only when the diff changes how tests reach the code (BN-349): one step per
 *      `bun scripts/ui/canary.ts <adapter> <id> --quick` (and `--quick --neutral` for vue, svelte,
 *      angular, solid and web). The triggers (`canaryPlan`):
 *      - a `vitest*.mts` anywhere (a package's configs, the root `vitest.config.mts`,
 *        `scripts/ui/vitest.shared.mts`, `tests/ui/vitest.neutral.mts`);
 *      - `packages/<fw>/test/neutral/adapter*` or `packages/<fw>/test/neutral/shims*`, or
 *        `tests/ui/src/neutral/web-adapter.ts` (web's adapter lives in the layer);
 *      - a path with `redirect-to-mirror`;
 *      - a new `packages/<fw>/src/<id>/index.ts` (a new component).
 *      A file of an adapter package canaries that adapter (its `vitest.neutral.config.mts` and
 *      `test/neutral/` the neutral mode only, its `vitest.config.mts` the own mode only); any other
 *      trigger canaries every adapter in both modes. The components: the new ones, else those the
 *      diff's source files reach in that adapter (`scripts/ui/affected.ts`; a component reached in
 *      upstream counts for every adapter), at most 3, else `switch`. The run prints why the
 *      canary ran or was skipped.
 *   4. `parity` (`--browser chromium --changed <ref> --columns auto --report --reuse`: the reference
 *      `next-react` and the columns of the adapters the diff changes, BN-348; plus the server HTML
 *      and APG columns for the primitive components). The step prints its differences and a
 *      total, writes `scripts/ui/reports/parity-differences.json` and exits 1 on a group not allowlisted or a
 *      server HTML / APG difference, so it fails the tier (BN-685).
 *   5. `parity-firefox-webkit` (`--browser firefox,webkit`, the same selection, no server HTML or APG
 *      column: step 4 ran them), only when the diff touches an escalation path (`escalation` in
 *      `scripts/ui/parity/changed.ts`). On Linux (`scripts/ui/lib/escalation-browsers.ts`, BN-621) it is
 *      `parity-firefox`: Firefox only and report only, since Linux has standing Firefox and
 *      WebKit differences; WebKit runs on macOS in CI (`verify (webkit)`).
 * `--tier push` (before a push), budget 20 min: the full `bun scripts/ui/test-all.ts` (warm caches,
 * builds and checks included), then `bun scripts/ui/parity/index.ts --browser chromium --changed <ref>`
 * with every column: the scenarios of everything not pushed yet. The full Chromium parity took
 * 1770 s on its own (2026-11-06, BN-357), so it runs at the milestone tier, with all browsers.
 * `--tier milestone` (a milestone close), budget 75 min, strictly one step after the other and
 * every step run: `test-all --cold --save-baseline`, `parity --browser all --no-cache`,
 * `canary.ts --all` and `--all --neutral`, `showcase-check` and `showcase-check --ssr`,
 * `perf size`, `page-size --check` and `pack-check`. `showcase-check` gets its own showcase Vite
 * server on a free port.
 * `--full` is `--tier push` (kept as an alias; it says so).
 *
 * The milestone tier as units (BN-636), for a machine that cannot hold the serial run (5 to 6 h on one 8x16
 * instance): `--tier milestone --plan` prints the units as JSON (name, step, command, expected
 * seconds), `--tier milestone --unit <name>` runs one exactly as its step does (own showcase server,
 * browser-slot lease, the step's `keep` lines) and writes `node_modules/.cache/verify/units/<name>.json`
 * beside its log, and `--tier milestone --merge <dir>` reads the results and prints one table per step
 * (a step passes when all its units pass; a unit with no result is `not run`), exit 1 on a failed
 * step or a missing unit. `ns-sp.sh <worktree> --milestone` runs the units, one Namespace instance
 * each, and merges. `--steps <name,...>` runs only those steps of the serial tier.
 *
 * Fail fast (`change` and `push`): the first step that fails stops the tier; the steps running
 * beside it are killed and the later ones are not run. `test-all` gets `--fail-fast` (its first
 * failing process stops it) and `--max-reruns 5` (a process with more than 5 failing files reruns
 * none: that is a break, not a flake); parity gets `--max-reruns 20` (more than 20 differing
 * scenarios are not run again alone; the reruns run four browsers side by side, so 12 take about
 * two minutes in Firefox). The milestone tier reruns as the tools do by default.
 *
 * Browsers: the run holds every browser slot of `scripts/ui/lib/lock.ts` for its whole length and
 * lends them to its steps (`lendEnv`). It waits with its tier as its priority (`change` before
 * every other run, then `push`; `milestone` after every run outside it) and is a unit of work per
 * group of steps: between two groups it gives the slots to a waiter of a higher priority (BN-365),
 * else nothing else takes a browser between two steps. Steps
 * that use a browser never run side by side (lesson of Phase A: a three-browser parity beside
 * `test-all` held both slots for 1h40m while `test-all`'s Chromium processes waited).
 *
 * Counts: the narrowed `test-all` gates each component it ran against its row in
 * `scripts/ui/reports/tests-by-component.json` (`FEWER <component> in <suite> (<env>)` fails, `MORE` is
 * printed); a changed adapter test file runs its component in full in the suites that hold it.
 *
 * The ref (`--since`, or `--ref`), unless given: the merge base of `HEAD` and
 * `private/next-architecture` (what is not pushed yet) when that is not `HEAD` itself, else
 * `HEAD~1`. Every ref also covers what is staged, unstaged or untracked (`git diff <ref>`).
 *
 * On Namespace (no `.git` in the shipped files): `NS_BASE=<ref> ns-sp.sh <worktree> --cmd 'bun scripts/ui/verify.ts --since base'`;
 * `ns-sp.sh` builds a git repo there whose one commit is `<ref>`'s tree, tagged `base`.
 *
 * Reuse (BN-709): the table's `Reused` column counts the `test-all` processes and parity column
 * runs taken from `node_modules/.cache/verify-reuse`, and the lines under it name each with its key.
 *
 * Each step's output goes to `node_modules/.cache/verify/<step>.log`. The summary is one table,
 * one row per step with its result and seconds, then the lines of each step that say why.
 */
import { withTypescript6 } from './lib/sources'
import { packageName, splitPackage } from './lib/layout'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createWriteStream, mkdirSync, writeFileSync } from 'node:fs'
import { createServer, type AddressInfo } from 'node:net'
import { relative, resolve } from 'node:path'
import { reuseCell, reuseLines } from './lib/reuse-report'
import {
  MILESTONE_STEPS,
  TEST_ALL_KEEP,
  mergeTable,
  mergeUnits,
  milestoneUnits,
  readUnits,
  summaryLines,
  type UnitResult,
} from './lib/milestone'

const ROOT = resolve(import.meta.dirname, '../..')
process.env.NODE_OPTIONS = withTypescript6()
const WORK = resolve(ROOT, 'node_modules/.cache/verify')

function arg(name: string) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? undefined : process.argv[i + 1]
}
const flag = (name: string) => process.argv.includes(`--${name}`)

function git(args: string[]) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' })
  return result.status === 0 ? result.stdout.trim() : undefined
}

function defaultRef() {
  const head = git(['rev-parse', 'HEAD'])
  const base = git(['merge-base', 'HEAD', 'private/next-architecture'])
  if (base && base !== head) return { ref: base, why: 'merge base with private/next-architecture' }
  return {
    ref: 'HEAD~1',
    why: base ? 'HEAD is pushed: the last commit' : 'no private/next-architecture',
  }
}

type Tier = 'change' | 'push' | 'milestone'
const TIERS: Tier[] = ['change', 'push', 'milestone']
/** Seconds; a tier over its budget is reported, not failed. */
const BUDGET: Record<Tier, number> = { change: 600, push: 1200, milestone: 4500 }

if (flag('full')) process.stderr.write('verify: --full is --tier push\n')
const tier = (arg('tier') ?? (flag('full') ? 'push' : 'change')) as Tier
if (!TIERS.includes(tier)) {
  console.error(`verify: --tier ${tier}: one of ${TIERS.join(', ')}`)
  process.exit(2)
}
const UNITS = resolve(WORK, 'units')
if (flag('plan') || arg('merge') !== undefined) {
  if (tier !== 'milestone') {
    console.error('verify: --plan and --merge are for --tier milestone')
    process.exit(2)
  }
  const units = milestoneUnits()
  if (flag('plan')) {
    console.log(
      JSON.stringify(
        {
          tier,
          budget: BUDGET[tier],
          units: units.map((u) => ({
            name: u.name,
            step: u.step,
            command: [
              ...(u.env ? Object.entries(u.env).map(([k, v]) => `${k}=${v}`) : []),
              ...u.command,
            ].join(' '),
            seconds: u.seconds,
          })),
        },
        null,
        2,
      ),
    )
    process.exit(0)
  }
  const { found, reasons } = readUnits(resolve(arg('merge')!), units)
  const merged = mergeUnits(units, found, reasons)
  const longest = Math.max(...merged.results.map((r) => r.seconds))
  console.log(
    [
      '',
      `verify --tier milestone --merge: ${units.length} units, longest ${longest}s`,
      '',
      ...mergeTable(merged),
    ].join('\n'),
  )
  process.exit(merged.ok ? 0 : 1)
}
const { affected, changedFiles, componentIds } = await import('./affected')
const { hasTarget } = await import('./canary')
const { acquire, lendEnv, priorityOf, SLOTS, yieldIfWanted } = await import('./lib/lock')

const given = arg('since') ?? arg('ref')
const { ref, why } = given ? { ref: given, why: 'given' } : defaultRef()
const failFast = tier !== 'milestone'
const CANARY_ADAPTERS = ['react-next', 'vue', 'svelte', 'angular', 'solid', 'web']
const NEUTRAL_ADAPTERS = ['vue', 'svelte', 'angular', 'solid', 'web']
/** The canary runs a change needs (rule in the header), and why. */
function canaryPlan(files: string[]) {
  const added = new Set([
    ...(git(['diff', '--name-only', '--no-renames', '--diff-filter=A', ref, '--']) ?? '').split(
      '\n',
    ),
    ...(git(['ls-files', '--others', '--exclude-standard']) ?? '').split('\n'),
  ])
  const modes = new Map<string, Set<'own' | 'neutral'>>()
  const want = (adapter: string, mode: 'own' | 'neutral') => {
    if (mode === 'neutral' && !NEUTRAL_ADAPTERS.includes(adapter)) return
    if (!modes.has(adapter)) modes.set(adapter, new Set())
    modes.get(adapter)!.add(mode)
  }
  const everywhere = () => {
    for (const adapter of CANARY_ADAPTERS)
      for (const mode of ['own', 'neutral'] as const) want(adapter, mode)
  }
  const reasons: string[] = []
  const created: { adapter: string; id: string }[] = []
  for (const file of files) {
    const pkg = splitPackage(file)?.pkg
    const own = pkg && CANARY_ADAPTERS.includes(pkg) ? pkg : undefined
    const name = file.split('/').pop()!
    const fresh = /^packages\/ui-([^/]+)\/src\/([^/]+)\/index\.ts$/.exec(file)?.map((part, i) => (i === 1 ? packageName(`ui-${part}`) : part))
    if (/^vitest[^/]*\.mts$/.test(name)) {
      if (own && name === 'vitest.neutral.config.mts') want(own, 'neutral')
      else if (own && name === 'vitest.config.mts') want(own, 'own')
      else if (own) {
        want(own, 'own')
        want(own, 'neutral')
      } else everywhere()
      reasons.push(`${file} (a Vitest config)`)
    } else if (own && /^packages\/ui-[^/]+\/test\/neutral\/(adapter|shims)/.test(file)) {
      want(own, 'neutral')
      reasons.push(`${file} (the neutral layer's routing)`)
    } else if (file === 'tests/ui/src/neutral/web-adapter.ts') {
      want('web', 'neutral')
      reasons.push(`${file} (the web adapter of the neutral layer)`)
    } else if (file.includes('redirect-to-mirror')) {
      everywhere()
      reasons.push(`${file} (the mirror's redirect)`)
    } else if (fresh && CANARY_ADAPTERS.includes(fresh[1]) && added.has(file)) {
      want(fresh[1], 'own')
      want(fresh[1], 'neutral')
      created.push({ adapter: fresh[1], id: fresh[2] })
      reasons.push(`${file} (a new component)`)
    }
  }
  // The components the diff's sources reach, per adapter (only when a canary runs at all).
  const reached = new Map<string, Set<string>>()
  if (modes.size)
    for (const reach of affected(ref, files, componentIds()).values())
      for (const hit of reach.components)
        for (const adapter of hit.pkg === 'react' ? CANARY_ADAPTERS : [hit.pkg]) {
          if (!reached.has(adapter)) reached.set(adapter, new Set())
          reached.get(adapter)!.add(hit.id)
        }
  const runs: { adapter: string; id: string; neutral: boolean }[] = []
  for (const [adapter, set] of modes)
    for (const mode of set) {
      const neutral = mode === 'neutral'
      const fromNew = created.filter((c) => c.adapter === adapter).map((c) => c.id)
      const ids = (fromNew.length ? fromNew : [...(reached.get(adapter) ?? [])])
        .filter((id) => hasTarget(adapter, id, neutral))
        .slice(0, 3)
      // `web` has no `switch` until its first wave: its harness targets stand in.
      const fallback = adapter === 'web' ? (neutral ? 'layer' : 'primitive') : 'switch'
      for (const id of ids.length ? ids : [fallback]) runs.push({ adapter, id, neutral })
    }
  return { runs, why: reasons }
}
const canary = tier === 'change' ? canaryPlan(changedFiles(ref)) : { runs: [], why: [] }


interface Step {
  name: string
  command: string[]
  /** The lines of the output the summary repeats. */
  keep: RegExp
  /** Its own showcase dev server, passed to the command as `--url`. */
  showcase?: boolean
  /** Environment of the command, on top of the run's. */
  env?: Record<string, string>
}

/** Each group's steps run side by side; the groups run one after the other. */
function plan(): Step[][] {
  if (tier === 'change')
    return [
      [
        {
          name: 'logic-budget',
          command: ['bun', 'scripts/ui/logic-budget.ts'],
          keep: /^Rose above|^  .* → /,
        },
        {
          name: 'docs/check',
          command: ['bun', 'scripts/ui/docs/gen.ts', '--check'],
          keep: /is stale|^docs --check: failed/,
        },
        {
          name: 'oxlint',
          command: ['bun', 'run', 'ui:lint', '--quiet'],
          keep: /^Found |^  x /,
        },
        {
          name: 'oxfmt',
          command: ['bun', 'run', 'ui:format'],
          keep: /^packages\/|^tests\/|^Format issues/,
        },
        {
          name: 'ngc angular',
          command: [
            'packages/ui-angular/node_modules/.bin/ngc',
            '-p',
            'packages/ui-angular/tsconfig.json',
            '--noEmit',
          ],
          keep: /error (TS|NG)\d+/,
        },
        {
          name: 'script tests',
          command: ['bun', 'scripts/ui/test-scripts.ts'],
          keep: /^FAILED |^script tests: /,
        },
      ],
      [
        {
          name: 'builds',
          command: ['bun', 'scripts/ui/test-all.ts', '--changed', ref, '--builds-only'],
          keep: /^--changed |^FAILED |\/build \| [01] \| [1-9]/,
        },
        {
          name: 'test-all',
          command: [
            'bun',
            'scripts/ui/test-all.ts',
            '--changed',
            ref,
            '--no-builds',
            // BN-350: a file whose two envs pass the same titles runs in one env only.
            '--env-dedupe',
            // BN-351, BN-709: a process whose inputs match a saved green run takes its counts.
            '--reuse',
            '--fail-fast',
            '--max-reruns',
            '5',
          ],
          keep: TEST_ALL_KEEP,
        },
      ],
      // A routing change (BN-349): the quick canary, one run at a time.
      ...canary.runs.map(({ adapter, id, neutral }) => [
        {
          name: `canary ${adapter}/${id}${neutral ? ' --neutral' : ''}`,
          command: [
            'bun',
            'scripts/ui/canary.ts',
            adapter,
            id,
            '--quick',
            ...(neutral ? ['--neutral'] : []),
          ],
          keep: /\| (HOLE|error|caught) \|/,
        },
      ]),
    ]
  if (tier === 'push')
    return [
      [
        {
          name: 'script tests',
          command: ['bun', 'scripts/ui/test-scripts.ts'],
          keep: /^FAILED |^script tests: /,
        },
        {
          name: 'test-all',
          command: ['bun', 'scripts/ui/test-all.ts', '--fail-fast', '--max-reruns', '5'],
          keep: TEST_ALL_KEEP,
        },
      ],
    ]
  return MILESTONE_STEPS.map((step) => [step])
}

interface Result {
  step: Step
  /** 'passed', 'failed', 'stopped' (killed by fail fast) or 'not run'. */
  status: 'passed' | 'failed' | 'stopped' | 'not run'
  code?: number
  seconds: number
  kept: string[]
  log: string
  /** What the step reused (BN-709): the lines `reuse ... hit` and `reuse parity` of its output. */
  reused: string[]
}

const children = new Set<ChildProcess>()
/** Kills a step's process group (the step and everything it started). */
function kill(child: ChildProcess) {
  try {
    process.kill(-child.pid!, 'SIGTERM')
  } catch {}
  setTimeout(() => {
    try {
      process.kill(-child.pid!, 'SIGKILL')
    } catch {}
  }, 3000).unref()
}
/** `--unit`: writes the unit's result before the process leaves on a signal (the instance's deadline). */
let beforeExit: ((signal: string) => void) | undefined
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
  process.on(signal, () => {
    for (const child of children) kill(child)
    beforeExit?.(signal)
    process.exit(130)
  })

async function freePort() {
  return new Promise<number>((done, fail) => {
    const server = createServer()
    server.once('error', fail)
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo
      server.close(() => done(port))
    })
  })
}

/** Starts `apps/ui-showcase`'s Vite server on a free port; resolves with its URL. */
async function showcaseServer(log: NodeJS.WritableStream) {
  const port = await freePort()
  const child = spawn(
    'bunx',
    ['vite', '--port', String(port), '--strictPort', '--host', '127.0.0.1'],
    {
      cwd: resolve(ROOT, 'apps/ui-showcase'),
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: true,
    },
  )
  children.add(child)
  child.stdout!.pipe(log, { end: false })
  child.stderr!.pipe(log, { end: false })
  const url = `http://127.0.0.1:${port}`
  const until = Date.now() + 120_000
  while (Date.now() < until) {
    try {
      if ((await fetch(url)).ok) return { url, child }
    } catch {}
    await new Promise((r) => setTimeout(r, 500))
  }
  kill(child)
  throw new Error(`the showcase server did not answer on ${url} within 120 s`)
}

let lent: Record<string, string> = {}

async function run(
  step: Step,
  started: Set<ChildProcess>,
  { dir = WORK, echo = false }: { dir?: string; echo?: boolean } = {},
): Promise<Result> {
  mkdirSync(dir, { recursive: true })
  const log = resolve(dir, `${step.name.replace(/\W+/g, '-')}.log`)
  const out = createWriteStream(log)
  const t0 = Date.now()
  let server: ChildProcess | undefined
  let command = step.command
  if (step.showcase) {
    try {
      const showcase = await showcaseServer(out)
      server = showcase.child
      command = [...command, '--url', showcase.url]
    } catch (e) {
      out.end(String(e))
      return {
        step,
        status: 'failed',
        code: 1,
        seconds: 0,
        kept: [String(e)],
        log: relative(ROOT, log),
        reused: [],
      }
    }
  }
  process.stderr.write(`verify: ${command.join(' ')}\n`)
  return new Promise((done) => {
    const child = spawn(command[0], command.slice(1), {
      cwd: ROOT,
      env: { ...process.env, ...step.env, ...lent },
      stdio: ['ignore', 'pipe', 'pipe'],
      // Its own process group, so fail fast can kill it with everything it started.
      detached: true,
    })
    children.add(child)
    started.add(child)
    let text = ''
    for (const stream of [child.stdout, child.stderr]) {
      stream.on('data', (chunk) => {
        out.write(chunk)
        if (echo) process.stdout.write(chunk)
        text += chunk
      })
    }
    child.on('close', (code, signal) => {
      children.delete(child)
      if (server) {
        kill(server)
        children.delete(server)
      }
      out.end()
      const seconds = Math.round((Date.now() - t0) / 1000)
      const stopped = (child as ChildProcess & { stoppedByVerify?: boolean }).stoppedByVerify
      const status = stopped ? 'stopped' : code === 0 ? 'passed' : 'failed'
      process.stderr.write(`verify: ${step.name} ${status}, ${seconds}s\n`)
      done({
        step,
        status,
        code: code ?? (signal ? 1 : 0),
        seconds,
        kept: text.split('\n').filter((line) => step.keep.test(line)),
        log: relative(ROOT, log),
        reused: reuseLines(text),
      })
    })
  })
}

const steps = arg('steps')?.split(',')
const groups = plan()
  .map((group) => (steps ? group.filter((step) => steps.includes(step.name)) : group))
  .filter((group) => group.length)
const header = `verify --tier ${tier}${tier === 'milestone' ? '' : ` --since ${ref} (${why})`}`
if (tier === 'change')
  console.log(
    canary.runs.length
      ? `canary: ${canary.runs.length} quick runs, for ${canary.why.join(', ')}`
      : 'canary: skipped (no Vitest config, neutral adapter or shim, mirror redirect or new component in the diff)',
  )

if (flag('dry-run')) {
  console.log(
    `${header}; budget ${BUDGET[tier] / 60} min${failFast ? ', fail fast' : ', every step runs'}`,
  )
  groups.forEach((group, i) => {
    for (const step of group)
      console.log(
        `  ${i + 1}${group.length > 1 ? ' (side by side)' : ''} ${step.name}: ${step.command.join(' ')}${step.showcase ? ' --url <its own showcase server>' : ''}`,
      )
  })
  process.exit(0)
}

const unitName = arg('unit')
if (unitName !== undefined) {
  if (tier !== 'milestone') {
    console.error('verify: --unit is for --tier milestone')
    process.exit(2)
  }
  const unit = milestoneUnits().find((u) => u.name === unitName)
  if (!unit) {
    console.error(`verify: no unit ${unitName}; the names are in --tier milestone --plan`)
    process.exit(2)
  }
  const stepOf = MILESTONE_STEPS.find((s) => s.name === unit.step)!
  mkdirSync(UNITS, { recursive: true })
  const write = (result: UnitResult) =>
    writeFileSync(resolve(UNITS, `${unit.name}.json`), `${JSON.stringify(result, null, 2)}\n`)
  const t0 = Date.now()
  beforeExit = (signal) =>
    write({
      name: unit.name,
      step: unit.step,
      status: 'failed',
      code: 130,
      seconds: Math.round((Date.now() - t0) / 1000),
      kept: [],
      log: relative(ROOT, resolve(UNITS, `${unit.name}.log`)),
      reason: `stopped by ${signal} (the unit's deadline)`,
    })
  const lease = await acquire(SLOTS, {
    label: `verify --unit ${unit.name}`,
    priority: priorityOf('milestone'),
  })
  lent = lendEnv(lease)
  const result = await run(
    {
      name: unit.name,
      command: unit.command,
      env: unit.env,
      keep: stepOf.keep,
      showcase: stepOf.showcase,
    },
    new Set(),
    { dir: UNITS, echo: true },
  )
  lease.release()
  write({
    name: unit.name,
    step: unit.step,
    status: result.status === 'passed' ? 'passed' : 'failed',
    code: result.code,
    seconds: result.seconds,
    kept: result.kept,
    log: result.log,
  })
  console.log(`verify --unit ${unit.name}: ${result.status}, ${result.seconds}s`)
  process.exit(result.status === 'passed' ? 0 : 1)
}

const t0 = Date.now()
// Every browser slot for the whole run, lent to the steps.
const lease = await acquire(SLOTS, { label: `verify --tier ${tier}`, priority: priorityOf(tier) })
lent = lendEnv(lease)
process.stderr.write(`verify: holding ${lease.slots} of ${SLOTS} browser slots\n`)

const results: Result[] = []
let failed = false
for (const group of groups) {
  // A unit boundary: a higher priority (a change tier beside a push or milestone run) goes now.
  await yieldIfWanted(lease)
  if (failed && failFast) {
    for (const step of group)
      results.push({ step, status: 'not run', seconds: 0, kept: [], log: '', reused: [] })
    continue
  }
  const started = new Set<ChildProcess>()
  const pending = group.map((step) =>
    run(step, started).then((result) => {
      // The first failure kills the steps running beside it.
      if (result.status === 'failed' && failFast)
        for (const child of started)
          if (child.exitCode === null && child.signalCode === null) {
            ;(child as ChildProcess & { stoppedByVerify?: boolean }).stoppedByVerify = true
            kill(child)
          }
      return result
    }),
  )
  const done = await Promise.all(pending)
  results.push(...done)
  if (done.some((result) => result.status === 'failed')) failed = true
}
lease.release()

const total = Math.round((Date.now() - t0) / 1000)
const lines = [
  '',
  `${header}: ${total}s${total > BUDGET[tier] ? `, over its budget of ${BUDGET[tier]}s` : ''}`,
  '',
  '| Step | Result | Seconds | Reused | Log |',
  '| --- | --- | --- | --- | --- |',
]
for (const r of results)
  lines.push(
    `| ${r.step.name} | ${r.status === 'failed' ? `FAILED (exit ${r.code})` : r.status} | ${r.seconds} | ${reuseCell(r.reused)} | ${r.log || '-'} |`,
  )
for (const r of results) {
  if (!r.reused.length) continue
  lines.push('', `${r.step.name} reused (inputs unchanged, key in brackets):`)
  for (const line of r.reused) lines.push(`  ${line}`)
}
for (const r of results) {
  if (!r.kept.length) continue
  lines.push('', `${r.step.name}:`)
  for (const line of summaryLines(r.kept)) lines.push(`  ${line}`)
}
console.log(lines.join('\n'))
process.exitCode = failed ? 1 : 0
