/**
 * Runtime measurements on the production build (dist/), in Chromium, on this machine.
 * Fresh page load per group and repetition; frameworks are interleaved (round robin, rotating
 * start) so machine drift is spread over all of them. Raw samples go to .size/runtime.json.
 * Groups: mount and toggles of Switches, Menu keypresses, and open and close of every component
 * with an open state (`app/popups.ts`, keyed by docs id); memory for the same popups and for
 * 1000 Switches. The 1-minute load average of the machine is sampled before every load.
 * `--groups` and `--columns` (BN-659, `groups.ts`) measure only some of them; the file has the
 * same shape, with a `partial` field, and the groups left out have no samples.
 */
import { chromium, type Page } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { withTypescript6 } from '../lib/sources'
import { POPUP_KINDS } from './app/popups'
import { FRAMEWORKS, parseGroups, type Framework, type Plan } from './groups'

const DIR = dirname(fileURLToPath(import.meta.url))
export { FRAMEWORKS, type Framework }

/** Presses per timing: see `navigate` in `app/common.ts`. */
const KEYPRESS_BATCH = 20
const KEYPRESS_WARMUP = 2
const KEYPRESS_SAMPLES = 40
/** Page loads of the keypress group per load: a page's JIT state moves its value as much as the machine. */
const KEYPRESS_PAGES = 10

export interface RuntimeOptions {
  loads: number
  /** Skip the production build (use an existing dist/). */
  skipBuild?: boolean
  /** `--groups`, see `groups.ts`; every group when absent. */
  groups?: string
  /** `--columns`; every framework when absent. */
  columns?: string
}

function buildApp() {
  const result = spawnSync('bunx', ['vite', 'build', '--config', resolve(DIR, 'vite.config.ts')], {
    cwd: DIR,
    stdio: 'inherit',
    timeout: 600_000,
    env: { ...process.env, NODE_OPTIONS: withTypescript6() },
  })
  if (result.status !== 0) {
    throw new Error('The production build failed')
  }
}

function serve(port: number) {
  const root = resolve(DIR, 'dist')
  return Bun.serve({
    port,
    async fetch(request) {
      const path = new URL(request.url).pathname
      const file = Bun.file(resolve(root, '.' + (path === '/' ? '/index.html' : path)))
      return (await file.exists()) ? new Response(file) : new Response('not found', { status: 404 })
    },
  })
}

const isPopup = (group: string) => (POPUP_KINDS as readonly string[]).includes(group)

type Samples = Record<string, number[]>
/** One entry per page load, each a map of metric -> samples. */
type Loads = Samples[]

async function metrics(page: Page, client: any) {
  for (let i = 0; i < 3; i++) await client.send('HeapProfiler.collectGarbage')
  const { metrics } = await client.send('Performance.getMetrics')
  const get = (name: string) => metrics.find((m: any) => m.name === name)?.value as number
  return { heap: get('JSHeapUsedSize'), nodes: get('Nodes'), listeners: get('JSEventListeners') }
}

export async function measureRuntime(options: RuntimeOptions) {
  const plan: Plan = parseGroups(options.groups, options.columns)
  if (!options.skipBuild || !existsSync(resolve(DIR, 'dist'))) buildApp()
  const server = serve(5196)
  const base = `http://localhost:${server.port}`
  const browser = await chromium.launch({
    args: [
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--js-flags=--expose-gc',
    ],
  })

  async function open(framework: Framework) {
    const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
    const page = await context.newPage()
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(`${base}/${framework}.html`)
    await page.waitForFunction('window.__ready === true')
    const client = await context.newCDPSession(page)
    await client.send('Performance.enable')
    return { context, page, client, errors }
  }

  const timing: Record<Framework, Record<string, Loads>> = {} as any
  const memory: Record<Framework, Record<string, Record<string, number>[]>> = {} as any
  const errors: Record<string, string[]> = {}
  for (const f of plan.frameworks) {
    timing[f] = Object.fromEntries(plan.timing.map((g) => [g, []]))
    memory[f] = Object.fromEntries(plan.memory.map((k) => [k, []]))
  }

  const WARMUP = 2
  const loadAverage: number[] = []
  for (let load = 0; load < options.loads; load++) {
    loadAverage.push(os.loadavg()[0])
    // Rotate the starting framework so none is always first or last.
    const order = [
      ...plan.frameworks.slice(load % plan.frameworks.length),
      ...plan.frameworks.slice(0, load % plan.frameworks.length),
    ]
    for (const group of plan.timing) {
      for (const framework of group === 'navigate'
        ? Array.from({ length: KEYPRESS_PAGES }, () => order).flat()
        : order) {
        const { context, page, errors: pageErrors } = await open(framework)
        const evaluate = <T>(code: string) => page.evaluate(code) as Promise<T>
        const out: Samples = {}
        const push = (name: string, values: number[]) => (out[name] ??= []).push(...values)
        try {
          if (group === 'mount') {
            const rows = await evaluate<{ commit: number; frame: number }[]>(`(async () => {
              const out = []
              for (let i = 0; i < ${WARMUP + 5}; i++) out.push(await window.__perf.mountSwitches(1000))
              return out
            })()`)
            const kept = rows.slice(WARMUP)
            push(
              'commit',
              kept.map((r) => r.commit),
            )
            push(
              'frame',
              kept.map((r) => r.frame),
            )
          } else if (isPopup(group)) {
            const rows = await evaluate<Record<string, number>[]>(
              `window.__perf.openClose('${group}', 200, ${WARMUP + 7})`,
            )
            for (const key of ['open', 'openFrame', 'close', 'closeFrame']) {
              push(
                key,
                rows.slice(WARMUP).map((r) => r[key]),
              )
            }
            const counted = await evaluate<Record<string, number>>(
              `window.__perf.mutations('${group}', 200)`,
            )
            push('openMutations', [counted.openMutations])
            push('closeMutations', [counted.closeMutations])
          } else if (group === 'navigate') {
            const rows = await evaluate<number[]>(
              `window.__perf.navigate(200, ${KEYPRESS_WARMUP + KEYPRESS_SAMPLES}, ${KEYPRESS_BATCH})`,
            )
            push('keypress', rows.slice(KEYPRESS_WARMUP))
          } else {
            const n = group === 'toggle20' ? 20 : group === 'toggle100' ? 100 : 1000
            const rows = await evaluate<Record<string, number>[]>(
              `window.__perf.toggle(${n}, ${WARMUP + (n >= 100 ? 10 : 8)})`,
            )
            for (const key of ['commit', 'frame', 'mutations', 'mutatedElements']) {
              push(
                key,
                rows.slice(WARMUP).map((r) => r[key]),
              )
            }
          }
        } catch (error) {
          pageErrors.push(`${group}: ${(error as Error).message}`)
        }
        timing[framework][group].push(out)
        if (pageErrors.length) (errors[framework] ??= []).push(...pageErrors)
        await context.close()
        process.stderr.write(`  load ${load + 1}/${options.loads} ${group} ${framework}\n`)
      }
    }
  }

  // Memory: fresh page per run; forced GC before each reading.
  for (let load = 0; load < (plan.memory.length ? Math.min(options.loads, 5) : 0); load++) {
    for (const framework of plan.frameworks) {
      loadAverage.push(os.loadavg()[0])
      for (const kind of plan.memory) {
        const { context, page, client, errors: pageErrors } = await open(framework)
        try {
          const empty = await metrics(page, client)
          await page.evaluate(
            `window.__perf.mountOnly('${kind}', ${kind === 'switches' ? 1000 : 200})`,
          )
          await page.waitForTimeout(300)
          const mounted = await metrics(page, client)
          let cycled = mounted
          let first = mounted
          if (kind !== 'switches') {
            await page.evaluate(`window.__perf.cycles('${kind}', 200, 1)`)
            await page.waitForTimeout(300)
            first = await metrics(page, client)
            await page.evaluate(`window.__perf.cycles('${kind}', 200, 19)`)
            await page.waitForTimeout(300)
            cycled = await metrics(page, client)
          }
          await page.evaluate('window.__perf.unmount()')
          await page.waitForTimeout(300)
          const after = await metrics(page, client)
          memory[framework][kind].push({
            emptyHeap: empty.heap,
            mountedHeap: mounted.heap,
            firstHeap: first.heap,
            firstNodes: first.nodes,
            firstListeners: first.listeners,
            cycledHeap: cycled.heap,
            afterUnmountHeap: after.heap,
            emptyNodes: empty.nodes,
            mountedNodes: mounted.nodes,
            cycledNodes: cycled.nodes,
            afterUnmountNodes: after.nodes,
            emptyListeners: empty.listeners,
            mountedListeners: mounted.listeners,
            cycledListeners: cycled.listeners,
            afterUnmountListeners: after.listeners,
          })
        } catch (error) {
          pageErrors.push(`memory ${kind}: ${(error as Error).message}`)
        }
        if (pageErrors.length) (errors[framework] ??= []).push(...pageErrors)
        await context.close()
      }
      process.stderr.write(`  memory load ${load + 1} ${framework}\n`)
    }
  }

  const version = browser.version()
  await browser.close()
  server.stop()
  loadAverage.push(os.loadavg()[0])
  const result = {
    chromium: version,
    loads: options.loads,
    loadAverage,
    timing,
    memory,
    errors,
    ...(plan.partial && { partial: { groups: options.groups ?? 'all', columns: plan.frameworks } }),
  }
  mkdirSync(resolve(DIR, '.size'), { recursive: true })
  writeFileSync(resolve(DIR, '.size/runtime.json'), JSON.stringify(result, null, 2))
  return result
}

const flag = (name: string) => {
  const i = process.argv.indexOf(name)
  return i === -1 ? undefined : process.argv[i + 1]
}

if (import.meta.main) {
  const loads = Number(
    process.argv.includes('--loads') ? process.argv[process.argv.indexOf('--loads') + 1] : 5,
  )
  const result = await measureRuntime({
    loads,
    skipBuild: process.argv.includes('--skip-build'),
    groups: flag('--groups'),
    columns: flag('--columns'),
  })
  console.log(JSON.stringify(result.errors, null, 2))
}
