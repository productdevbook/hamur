/**
 * A profile of mounting 1000 Switches per framework (BN-581), on the perf page built unminified
 * with source maps (`app/dist-prof/`), in Chromium:
 *
 *   bun scripts/ui/perf/profile.ts [--frameworks react-next,vue] [--skip-build] [--mounts 5]
 *
 * Per framework it prints the CPU self time of each layer (kernel = `packages/ui-core/src/primitive`,
 * core, dom, renderer, framework, page, gc) over the mounts and the kernel's functions by self
 * time; the bytes allocated per Switch by layer and by kernel function (the sampling heap
 * profiler, collected objects included); and the objects per Switch a heap snapshot holds after
 * the mount, against one taken before it, by V8 type and name.
 *
 *   bun scripts/ui/perf/profile.ts --popup combobox [--frameworks angular] [--items 200] [--skip-build]
 *
 * prints only the CPU profile of the popup's open (the gesture to the frame after the items are
 * in the DOM, `--mounts` opens), with the renderer and framework functions by self time and by
 * inclusive time.
 */
import { chromium, type CDPSession } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { FRAMEWORKS } from './runtime'

const DIR = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(DIR, 'app/dist-prof')
const N = 1000
const arg = (name: string) =>
  process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined
const frameworks = (arg('--frameworks')?.split(',') ?? FRAMEWORKS) as string[]
const mounts = Number(arg('--mounts') ?? 5)
const popup = arg('--popup')
const items = Number(arg('--items') ?? 200)
const callersOf = arg('--callers')

if (!process.argv.includes('--skip-build')) {
  await build({
    configFile: resolve(DIR, 'vite.config.ts'),
    logLevel: 'warn',
    build: { outDir: OUT, minify: false, sourcemap: true },
  })
}

const server = Bun.serve({
  port: 5197,
  async fetch(request) {
    const path = new URL(request.url).pathname
    const file = Bun.file(resolve(OUT, '.' + path))
    return (await file.exists()) ? new Response(file) : new Response('not found', { status: 404 })
  },
})
const base = `http://localhost:${server.port}`

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
/** Per generated line, its segments as [column, source index], from a source map's `mappings`. */
function decode(mappings: string) {
  const lines: number[][][] = []
  let sourceIndex = 0
  for (const line of mappings.split(';')) {
    const segments: number[][] = []
    let column = 0
    for (const segment of line.split(',')) {
      if (!segment) continue
      const values: number[] = []
      let value = 0
      let shift = 0
      for (const char of segment) {
        const digit = B64.indexOf(char)
        value += (digit & 31) << shift
        if (digit & 32) shift += 5
        else {
          values.push(value & 1 ? -(value >>> 1) : value >>> 1)
          value = 0
          shift = 0
        }
      }
      column += values[0]
      if (values.length > 1) {
        sourceIndex += values[1]
        segments.push([column, sourceIndex])
      }
    }
    lines.push(segments)
  }
  return lines
}

const maps = new Map<string, { sources: string[]; lines: number[][][] } | null>()
function source(url: string, line: number, column: number) {
  if (!url.startsWith(base)) return ''
  const path = new URL(url).pathname
  if (!maps.has(path)) {
    let map = null
    try {
      const json = JSON.parse(readFileSync(resolve(OUT, `.${path}.map`), 'utf8'))
      map = { sources: json.sources as string[], lines: decode(json.mappings) }
    } catch {}
    maps.set(path, map)
  }
  const map = maps.get(path)
  const segments = map?.lines[line]
  if (!map || !segments?.length) return path
  let found = segments[0]
  for (const segment of segments) {
    if (segment[0] > column) break
    found = segment
  }
  return map.sources[found[1]]
}

const RENDERERS = /packages\/(ui-react|ui-vue|ui-svelte|ui-angular|ui-solid)\/src\//
function layer(file: string, name: string) {
  if (!file) {
    if (name === '(garbage collector)') return 'gc'
    if (name === '(idle)' || name === '(program)' || name === '(root)') return 'other'
    return 'native'
  }
  if (file.includes('packages/ui-core/src/primitive/')) return 'kernel'
  if (file.includes('packages/ui-core/src/')) return 'core'
  if (file.includes('packages/ui-dom/src/')) return 'dom'
  if (RENDERERS.test(file) || file.includes('packages/ui-utils/')) return 'renderer'
  if (file.includes('node_modules/')) return 'framework'
  if (file.includes('scripts/ui/perf/app/')) return 'page'
  return 'other'
}
const short = (file: string) => file.replace(/^.*packages\/ui-core\/src\/primitive\//, '')

interface CallFrame {
  functionName: string
  url: string
  lineNumber: number
  columnNumber: number
}
const where = (frame: CallFrame) =>
  source(frame.url, frame.lineNumber, frame.columnNumber) as string
const add = (map: Map<string, number>, key: string, value: number) =>
  map.set(key, (map.get(key) ?? 0) + value)
const top = (map: Map<string, number>, n: number, scale: number, digits: number) =>
  [...map]
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy; toSorted is not in the scripts lib
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([k, v]) => `${k} ${(v * scale).toFixed(digits)}`)
    .join(', ')

async function cpu(client: CDPSession, page: any) {
  const layers = new Map<string, number>()
  const kernel = new Map<string, number>()
  const renderer = new Map<string, number>()
  const framework = new Map<string, number>()
  let total = 0
  await client.send('Profiler.enable')
  await client.send('Profiler.setSamplingInterval', { interval: 50 })
  for (let i = 0; i < mounts; i++) {
    await client.send('Profiler.start')
    await page.evaluate(`window.__perf.mountOnly('switches', ${N})`)
    const { profile } = await client.send('Profiler.stop')
    await page.evaluate('window.__perf.unmount()')
    const byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n]))
    const counts = new Map<number, number>()
    profile.samples.forEach((id: number, at: number) =>
      counts.set(id, (counts.get(id) ?? 0) + (profile.timeDeltas[at] ?? 0)),
    )
    for (const [id, us] of counts) {
      const frame: CallFrame = byId.get(id).callFrame
      const file = where(frame)
      const l = layer(file, frame.functionName)
      if (l === 'other') continue
      total += us
      add(layers, l, us)
      const name = `${short(file)}:${frame.functionName || '(anonymous)'}`
      if (l === 'kernel') add(kernel, name, us)
      if (l === 'renderer') add(renderer, name.replace(/^.*packages\//, ''), us)
      if (l === 'framework') add(framework, name.replace(/^.*node_modules\//, ''), us)
    }
  }
  const ms = 1 / 1000 / mounts
  return {
    line: `cpu ms per mount of ${N}: total ${(total * ms).toFixed(1)}; ${top(layers, 10, ms, 2)}`,
    kernel: `kernel self ms: ${top(kernel, 14, ms, 2)}`,
    renderer: `renderer self ms: ${top(renderer, 16, ms, 2)}`,
    framework: `framework self ms: ${top(framework, 16, ms, 2)}`,
  }
}

async function openProfile(client: CDPSession, page: any, kind: string) {
  const self = new Map<string, number>()
  const inclusive = new Map<string, number>()
  const layers = new Map<string, number>()
  const callers = new Map<string, number>()
  let total = 0
  await client.send('Profiler.enable')
  await client.send('Profiler.setSamplingInterval', { interval: 50 })
  await page.evaluate(`window.__perf.mountOnly('${kind}', ${items})`)
  for (let i = 0; i < 3; i++) {
    await page.evaluate(
      `window.__perf.open('${kind}', ${items}).then(() => window.__perf.close('${kind}'))`,
    )
  }
  for (let i = 0; i < mounts; i++) {
    await client.send('Profiler.start')
    await page.evaluate(`window.__perf.open('${kind}', ${items})`)
    const { profile } = await client.send('Profiler.stop')
    await page.evaluate(`window.__perf.close('${kind}')`)
    const byId = new Map<number, any>(profile.nodes.map((n: any) => [n.id, n]))
    const own = new Map<number, number>()
    profile.samples.forEach((id: number, at: number) =>
      own.set(id, (own.get(id) ?? 0) + (profile.timeDeltas[at] ?? 0)),
    )
    const parent = new Map<number, number>()
    for (const n of profile.nodes) for (const c of n.children ?? []) parent.set(c, n.id)
    const name = (id: number) => {
      const frame: CallFrame = byId.get(id).callFrame
      const file = where(frame)
      return {
        file,
        key: `${short(file).replace(/^.*(packages|node_modules)\//, '')}:${frame.functionName || '(anonymous)'}`,
      }
    }
    for (const [id, us] of own) {
      const { file, key } = name(id)
      const l = layer(file, byId.get(id).callFrame.functionName)
      if (l === 'other') continue
      total += us
      add(layers, l, us)
      add(self, key, us)
      if (callersOf && key.endsWith(callersOf)) {
        const chain: string[] = []
        for (let at = parent.get(id), n = 0; at !== undefined && n < 4; at = parent.get(at), n++)
          chain.push(name(at).key.replace(/^.*\//, ''))
        add(callers, chain.join(' < '), us)
      }
      const seen = new Set<string>()
      for (let at: number | undefined = id; at !== undefined; at = parent.get(at)) {
        const k = name(at).key
        if (seen.has(k)) continue
        seen.add(k)
        add(inclusive, k, us)
      }
    }
  }
  await page.evaluate('window.__perf.unmount()')
  const ms = 1 / 1000 / mounts
  return [
    `cpu ms per open of ${items} ${kind} items: total ${(total * ms).toFixed(1)}; ${top(layers, 10, ms, 2)}`,
    `self ms: ${top(self, 30, ms, 2)}`,
    `inclusive ms: ${top(inclusive, 40, ms, 2)}`,
    ...(callersOf ? [`callers of ${callersOf} (self ms): ${top(callers, 12, ms, 2)}`] : []),
  ]
}

async function allocation(client: CDPSession, page: any) {
  const layers = new Map<string, number>()
  const kernel = new Map<string, number>()
  await client.send('HeapProfiler.enable')
  await client.send('HeapProfiler.collectGarbage')
  await client.send('HeapProfiler.startSampling', {
    samplingInterval: 128,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true,
  })
  await page.evaluate(`window.__perf.mountOnly('switches', ${N})`)
  const { profile } = await client.send('HeapProfiler.stopSampling')
  await page.evaluate('window.__perf.unmount()')
  const walk = (node: any) => {
    const file = where(node.callFrame)
    const l = layer(file, node.callFrame.functionName)
    add(layers, l, node.selfSize)
    if (l === 'kernel')
      add(kernel, `${short(file)}:${node.callFrame.functionName || '(anonymous)'}`, node.selfSize)
    for (const child of node.children) walk(child)
  }
  walk(profile.head)
  const total = [...layers.values()].reduce((a, b) => a + b, 0)
  return {
    line: `bytes allocated per Switch: total ${(total / N).toFixed(0)}; ${top(layers, 10, 1 / N, 0)}`,
    kernel: `kernel bytes per Switch: ${top(kernel, 14, 1 / N, 0)}`,
  }
}

async function snapshot(client: CDPSession) {
  const chunks: string[] = []
  const onChunk = (e: { chunk: string }) => chunks.push(e.chunk)
  client.on('HeapProfiler.addHeapSnapshotChunk', onChunk)
  for (let i = 0; i < 3; i++) await client.send('HeapProfiler.collectGarbage')
  await client.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false })
  client.off('HeapProfiler.addHeapSnapshotChunk', onChunk)
  const snap = JSON.parse(chunks.join(''))
  const { meta } = snap.snapshot
  const fields: string[] = meta.node_fields
  const types: string[] = meta.node_types[0]
  const width = fields.length
  const [iType, iName, iSize] = ['type', 'name', 'self_size'].map((f) => fields.indexOf(f))
  const count = new Map<string, number>()
  const bytes = new Map<string, number>()
  const nodes: number[] = snap.nodes
  for (let i = 0; i < nodes.length; i += width) {
    const type = types[nodes[i + iType]]
    let name = snap.strings[nodes[i + iName]] as string
    if (type === 'closure') name ||= '(anonymous)'
    else if (type === 'object' || type === 'native') name = name.split(' ')[0]
    else if (type === 'string' || type === 'concatenated string' || type === 'sliced string')
      name = ''
    else if (type === 'code' || type === 'hidden') name = name.split(' ')[0]
    const key = `${type}:${name}`
    add(count, key, 1)
    add(bytes, key, nodes[i + iSize])
  }
  return { count, bytes }
}

const browser = await chromium.launch({ args: ['--js-flags=--expose-gc'] })
for (const framework of frameworks) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 800 } })
  const page = await context.newPage()
  const client = await context.newCDPSession(page)
  await page.goto(`${base}/${framework}.html`)
  await page.waitForFunction('window.__ready === true')
  if (popup) {
    console.log(`\n## ${framework} ${popup}`)
    for (const line of await openProfile(client, page, popup)) console.log(line)
    await context.close()
    continue
  }
  for (let i = 0; i < 3; i++) await page.evaluate(`window.__perf.mountSwitches(${N})`)

  const c = await cpu(client, page)
  const a = await allocation(client, page)
  const before = await snapshot(client)
  await page.evaluate(`window.__perf.mountOnly('switches', ${N})`)
  const after = await snapshot(client)
  await page.evaluate('window.__perf.unmount()')

  const diff = [...after.count].map(([k, v]) => [k, (v - (before.count.get(k) ?? 0)) / N] as const)
  const diffBytes = [...after.bytes].map(
    ([k, v]) => [k, (v - (before.bytes.get(k) ?? 0)) / N] as const,
  )
  const objects = diff.reduce((s, [, v]) => s + v, 0)
  const retained = diffBytes.reduce((s, [, v]) => s + v, 0)
  const rows = diff
    .filter(([, v]) => v >= 0.5)
    // oxlint-disable-next-line unicorn/no-array-sort -- sorts a copy; toSorted is not in the scripts lib
    .sort((x, y) => y[1] - x[1])
    .slice(0, 40)
    .map(([k, v]) => `${k} ${v.toFixed(1)}`)
  console.log(`\n## ${framework}`)
  console.log(c.line)
  console.log(c.kernel)
  console.log(c.renderer)
  console.log(c.framework)
  console.log(a.line)
  console.log(a.kernel)
  console.log(`heap objects per Switch: ${objects.toFixed(1)} (${retained.toFixed(0)} bytes)`)
  console.log(`objects per Switch by type: ${rows.join(', ')}`)
  await context.close()
}
await browser.close()
server.stop()
