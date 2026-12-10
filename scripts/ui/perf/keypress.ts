/**
 * What one ArrowDown costs in the 200-item Menu of a framework's perf page (BN-583).
 *
 *   bun scripts/ui/perf/keypress.ts [--frameworks svelte,react-next] [--presses 30] [--top 25]
 *
 * Builds the pages unminified into `dist-keypress/` and, per framework, presses ArrowDown on the
 * open menu 5 times (warm-up) and then `--presses` times, twice: once under the CPU profiler
 * (self time per function, sampled at 100 us) and once under precise coverage (calls per
 * function) with a MutationObserver (DOM records per press). It prints the functions with the
 * most self time and the most calls, and the records, per press.
 *
 *   bun scripts/ui/perf/keypress.ts --time 5 [--frameworks react-upstream,svelte]
 *
 * With `--time <loads>` it only times `navigate` (what `runtime.ts` times: samples of 20 presses
 * in one timing, `--presses` samples here) over that many page loads per framework and prints each one's median in ms and as a ratio to upstream React.
 */
import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
const arg = (name: string, fallback: string) => {
  const index = process.argv.indexOf(`--${name}`)
  return index === -1 ? fallback : process.argv[index + 1]
}
const frameworks = arg('frameworks', 'svelte').split(',')
const presses = Number(arg('presses', '30'))
const top = Number(arg('top', '25'))
const WARMUP = 5
const TIME_WARMUP = 2

const built = process.argv.includes('--skip-build')
  ? { status: 0 }
  : spawnSync(
      'bunx',
      [
        'vite',
        'build',
        '--config',
        resolve(DIR, 'vite.config.ts'),
        '--minify',
        'false',
        '--outDir',
        resolve(DIR, 'dist-keypress'),
      ],
      { cwd: DIR, stdio: 'inherit', timeout: 600_000 },
    )
if (built.status !== 0) throw new Error('The build failed')

const root = resolve(DIR, 'dist-keypress')
const server = Bun.serve({
  port: 5197,
  async fetch(request) {
    const path = new URL(request.url).pathname
    const file = Bun.file(resolve(root, '.' + (path === '/' ? '/index.html' : path)))
    return (await file.exists()) ? new Response(file) : new Response('not found', { status: 404 })
  },
})

const browser = await chromium.launch({
  args: [
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
    '--js-flags=--expose-gc',
  ],
})

const timeLoads = Number(arg('time', '0'))
if (timeLoads > 0) {
  const names = ['react-upstream', ...frameworks.filter((name) => name !== 'react-upstream')]
  const samples = new Map<string, number[]>(names.map((name) => [name, []]))
  for (let load = 0; load < timeLoads; load++) {
    const order = [...names.slice(load % names.length), ...names.slice(0, load % names.length)]
    for (const name of order) {
      const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
      const page = await context.newPage()
      await page.goto(`http://localhost:${server.port}/${name}.html`)
      await page.waitForFunction('window.__ready === true')
      const rows = (await page.evaluate(
        `window.__perf.navigate(200, ${TIME_WARMUP + presses}, 20)`,
      )) as number[]
      samples.get(name)!.push(...rows.slice(TIME_WARMUP))
      await context.close()
    }
  }
  const median = (values: number[]) =>
    [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
  const base = median(samples.get('react-upstream')!)
  for (const [name, values] of samples) {
    console.log(
      `${name.padEnd(16)} median ${median(values).toFixed(3)} ms, ratio to upstream React ${(median(values) / base).toFixed(2)} (${values.length} samples)`,
    )
  }
  await browser.close()
  server.stop()
  process.exit(0)
}

async function session(framework: string) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
  const page = await context.newPage()
  await page.goto(`http://localhost:${server.port}/${framework}.html`)
  await page.waitForFunction('window.__ready === true')
  const client = await context.newCDPSession(page)
  await page.evaluate(`(async () => {
    await window.__perf.mountOnly('menu', 200)
    document.querySelector('[data-bench-trigger]').click()
    const start = performance.now()
    while (document.querySelectorAll('[role=menuitem]').length < 200 && performance.now() - start < 5000) {
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    await new Promise((resolve) => setTimeout(resolve, 150))
  })()`)
  const press = (count: number) =>
    page.evaluate(`(async () => {
      const frame = () => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
      for (let i = 0; i < ${count}; i++) {
        const previous = document.querySelector('[data-highlighted]')
        const target = document.activeElement ?? document.body
        target.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
        const start = performance.now()
        while (document.querySelector('[data-highlighted]') === previous && performance.now() - start < 2000) {
          await new Promise((resolve) => setTimeout(resolve, 0))
        }
        await frame()
      }
    })()`)
  return { context, page, client, press }
}

const where = (frame: { functionName: string; url: string; lineNumber: number }) =>
  `${frame.functionName || '(anonymous)'} ${frame.url.split('/').slice(-2).join('/')}:${frame.lineNumber + 1}`

for (const framework of frameworks) {
  console.log(`\n## ${framework}`)

  {
    const { context, client, press } = await session(framework)
    await press(WARMUP)
    await client.send('Profiler.enable')
    await client.send('Profiler.setSamplingInterval', { interval: 100 })
    await client.send('Profiler.start')
    await press(presses)
    const { profile } = await client.send('Profiler.stop')
    const byId = new Map<number, any>(profile.nodes.map((node: any) => [node.id, node]))
    const self = new Map<string, number>()
    let total = 0
    profile.samples.forEach((id: number, index: number) => {
      const delta = profile.timeDeltas[index] ?? 0
      const name = where(byId.get(id).callFrame)
      self.set(name, (self.get(name) ?? 0) + delta)
      total += delta
    })
    console.log(
      `CPU profile: ${(total / 1000).toFixed(1)} ms over ${presses} presses, self time per function`,
    )
    for (const [name, time] of [...self].sort((a, b) => b[1] - a[1]).slice(0, top)) {
      console.log(`  ${(time / 1000 / presses).toFixed(3).padStart(8)} ms/press  ${name}`)
    }
    await context.close()
  }

  {
    const { context, page, client, press } = await session(framework)
    await press(WARMUP)
    await page.evaluate(`(() => {
      window.__records = []
      window.__observer = new MutationObserver((list) => window.__records.push(...list.map((r) => r.type + ':' + (r.attributeName ?? '') + ':' + r.target.nodeName)))
      window.__observer.observe(document, { subtree: true, childList: true, attributes: true, characterData: true })
    })()`)
    await client.send('Profiler.enable')
    await client.send('Profiler.startPreciseCoverage', { callCount: true, detailed: false })
    await client.send('Profiler.takePreciseCoverage')
    await press(presses)
    const { result } = await client.send('Profiler.takePreciseCoverage')
    const calls = new Map<string, number>()
    for (const script of result) {
      for (const fn of script.functions) {
        const count = fn.ranges[0].count
        if (count > 0 && fn.functionName) {
          const name = `${fn.functionName} ${script.url.split('/').slice(-2).join('/')}`
          calls.set(name, (calls.get(name) ?? 0) + count)
        }
      }
    }
    console.log(`Calls per press (precise coverage), most first`)
    for (const [name, count] of [...calls].sort((a, b) => b[1] - a[1]).slice(0, top)) {
      console.log(`  ${(count / presses).toFixed(2).padStart(8)}  ${name}`)
    }
    const records = (await page.evaluate('window.__records')) as string[]
    const kinds = new Map<string, number>()
    for (const record of records) kinds.set(record, (kinds.get(record) ?? 0) + 1)
    console.log(`DOM records: ${(records.length / presses).toFixed(2)} per press`)
    for (const [kind, count] of [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
      console.log(`  ${(count / presses).toFixed(2).padStart(8)}  ${kind}`)
    }
    await context.close()
  }
}

await browser.close()
server.stop()
