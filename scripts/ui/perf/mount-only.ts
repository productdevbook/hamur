import { chromium } from '@playwright/test'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
const loads = Number(process.argv[2] ?? 7)
if (!process.argv.includes('--skip-build')) {
  spawnSync('bunx', ['vite', 'build', '--config', resolve(DIR, 'vite.config.ts')], {
    cwd: DIR,
    stdio: 'inherit',
  })
}
const server = Bun.serve({
  port: 5196,
  async fetch(request) {
    const file = Bun.file(resolve(DIR, 'dist', '.' + new URL(request.url).pathname))
    return (await file.exists()) ? new Response(file) : new Response('nf', { status: 404 })
  },
})
const browser = await chromium.launch({ args: ['--js-flags=--expose-gc'] })
const fw = ['react-upstream', 'svelte']
const out: Record<string, number[]> = { 'react-upstream': [], svelte: [] }
const median = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
for (let load = 0; load < loads; load++) {
  for (const f of load % 2 ? [...fw].reverse() : fw) {
    const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
    const page = await context.newPage()
    await page.goto(`http://localhost:${server.port}/${f}.html`)
    await page.waitForFunction('window.__ready === true')
    const rows: { commit: number }[] = await page.evaluate(
      `(async () => { const o = []; for (let i = 0; i < 7; i++) o.push(await window.__perf.mountSwitches(1000)); return o })()`,
    )
    out[f].push(median(rows.slice(2).map((r) => r.commit)))
    await context.close()
  }
}
const [r, s] = [median(out['react-upstream']), median(out.svelte)]
console.log(
  JSON.stringify(out),
  `react ${r.toFixed(1)} svelte ${s.toFixed(1)} ratio ${(s / r).toFixed(3)}`,
)
await browser.close()
server.stop()
