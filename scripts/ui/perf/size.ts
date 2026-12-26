/**
 * Every bundle uses the package build transform that omits static option descriptions.
 * Bundle size per component: min + gzip, framework runtime excluded (and measured separately).
 *
 * Every subpath of every column is bundled on its own (one Vite library build per subpath,
 * framework external, minified): its "total" is what an app that imports only that subpath pays.
 * The documented components (`scripts/ui/reports/docs/index.json`) are split into "own" and "shared" by
 * module: a module that the build of at least one other documented component of the same column
 * also contains is shared, any other module is the component's own. A chunk's minified and gzip
 * bytes are divided among its modules in proportion to their rendered (pre-minification) length,
 * so own + shared = total exactly, and the split itself is an estimate.
 * Result: .size/result.json (split, shared modules, framework runtimes) and .size/budget.json.
 */
import angular from '@analogjs/vite-plugin-angular'
import solid from '@solidjs/vite-plugin'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import react from '@vitejs/plugin-react'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { build, type Plugin } from 'vite'
import { DEV_PREFIX } from '../../../packages/ui-core/src/primitive/dev'
import { optionDocs } from '../release/option-docs'

const DIR = dirname(fileURLToPath(import.meta.url))
const OUT = resolve(DIR, '.size')

const ROOT = resolve(DIR, '../../..')

/**
 * Every component of the documentation (`scripts/ui/reports/docs/index.json`, written by
 * `bun scripts/ui/docs/gen.ts`), by its subpath id. Each entry re-exports the whole subpath, so a
 * component's cost is all of its parts, as an `import { X } from '<pkg>/<id>'` pays before tree
 * shaking removes unused parts.
 */
const COMPONENTS: string[] = (
  JSON.parse(readFileSync(resolve(ROOT, 'scripts/ui/reports/docs/index.json'), 'utf8')) as {
    components: { id: string }[]
  }
).components.map((c) => c.id)

type Budget = Record<string, Record<string, Size>>

export interface Column {
  id: string
  label: string
  /** Package whose subpath `/<component>` is imported. */
  pkg: string
  plugins: () => Plugin[]
}

export const columns: Column[] = [
  { id: 'next-react', label: 'Next React', pkg: '@hamur/ui-react', plugins: () => react() },
  { id: 'vue', label: 'Vue', pkg: '@hamur/ui-vue', plugins: () => [] },
  { id: 'svelte', label: 'Svelte', pkg: '@hamur/ui-svelte', plugins: () => svelte() },
  {
    id: 'angular',
    label: 'Angular',
    pkg: '@hamur/ui-angular',
    plugins: () => [
      ...angular({
        jit: false,
        tsconfig: resolve(DIR, 'tsconfig.json'),
        workspaceRoot: DIR,
      }),
    ],
  },
  // The client build: the plugin resolves the `solid` condition (the shipped sources) and compiles
  // them for the browser, as a Solid app does (BN-208).
  { id: 'solid', label: 'Solid', pkg: '@hamur/ui-solid', plugins: () => solid() },
  // The components the web package has (its waves, BN-554 to BN-558): `src/<id>/index.ts`.
  { id: 'web', label: 'Web', pkg: '@hamur/ui-web', plugins: () => [] },
]

export const EXTERNAL = [
  /^react($|\/)/,
  /^react-dom($|\/)/,
  /^vue($|\/)/,
  /^svelte($|\/)/,
  /^@angular\//,
  // `@angular/core` depends on both, so every Angular app already has them.
  /^rxjs($|\/)/,
  /^tslib$/,
  /^solid-js($|\/)/,
  /^@solidjs\//,
]

export const gzip = (code: string) => gzipSync(code, { level: 9 }).length
export const bytes = (code: string) => Buffer.byteLength(code)

export interface Size {
  min: number
  gzip: number
}
const add = (a: Size, b: Size): Size => ({ min: a.min + b.min, gzip: a.gzip + b.gzip })
const zero = (): Size => ({ min: 0, gzip: 0 })

export async function bundle(
  plugins: Plugin[],
  entries: Record<string, string>,
  outDir: string,
  external: (string | RegExp)[] | undefined,
) {
  const result: any = await build({
    root: DIR,
    configFile: false,
    logLevel: 'silent',
    plugins: [...plugins, optionDocs],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
      __VUE_OPTIONS_API__: 'true',
      __VUE_PROD_DEVTOOLS__: 'false',
      __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: 'false',
      // Defined by Angular's browser build, so server-only branches drop out.
      ngServerMode: 'false',
    },
    build: {
      outDir,
      emptyOutDir: true,
      minify: true,
      write: false,
      lib: { entry: entries, formats: ['es'] },
      rollupOptions: {
        external,
        output: { entryFileNames: '[name].js', chunkFileNames: 'chunk-[hash].js' },
      },
    },
  })
  const output = (Array.isArray(result) ? result[0] : result).output as any[]
  return output.filter((o) => o.type === 'chunk') as {
    fileName: string
    code: string
    isEntry: boolean
    imports: string[]
    modules: Record<string, { renderedLength: number }>
  }[]
}

function runtimeEntries(): Record<string, { code: string; plugins: Plugin[] }> {
  return {
    react: {
      code: `import { createRoot } from 'react-dom/client'\nimport { createElement } from 'react'\ncreateRoot(document.body).render(createElement('div'))\n`,
      plugins: react(),
    },
    vue: {
      code: `import { createApp, h } from 'vue'\ncreateApp({ render: () => h('div') }).mount(document.body)\n`,
      plugins: [],
    },
    svelte: {
      code: `import { mount } from 'svelte'\nimport Empty from './Empty.svelte'\nmount(Empty, { target: document.body })\n`,
      plugins: svelte(),
    },
    angular: {
      code: `import { Component, provideZonelessChangeDetection } from '@angular/core'\nimport { bootstrapApplication } from '@angular/platform-browser'\n@Component({ selector: 'app-root', template: '<div></div>' })\nclass Root {}\nbootstrapApplication(Root, { providers: [provideZonelessChangeDetection()] })\n`,
      plugins: [
        ...angular({
          jit: false,
          tsconfig: resolve(DIR, 'tsconfig.json'),
          workspaceRoot: DIR,
        }),
      ],
    },
    solid: {
      code: `import { render } from '@solidjs/web'\nrender(() => document.createElement('div'), document.body)\n`,
      plugins: solid(),
    },
  }
}

function writeRuntimeEntries() {
  const rt = resolve(OUT, 'runtime')
  mkdirSync(rt, { recursive: true })
  writeFileSync(resolve(rt, 'Empty.svelte'), '<div></div>\n')
  for (const [id, { code }] of Object.entries(runtimeEntries())) {
    writeFileSync(resolve(rt, `${id}.ts`), code)
  }
}

type Chunks = Awaited<ReturnType<typeof bundle>>

/** Minified and gzip bytes of each module of a build: each chunk's bytes, shared out by length. */
export function moduleSizes(chunks: Chunks) {
  const sizes = new Map<string, Size>()
  for (const chunk of chunks) {
    const min = bytes(chunk.code)
    const gz = gzip(chunk.code)
    const modules = Object.entries(chunk.modules).filter(([, m]) => m.renderedLength > 0)
    const length = modules.reduce((sum, [, m]) => sum + m.renderedLength, 0)
    for (const [id, m] of modules) {
      const share = m.renderedLength / length
      sizes.set(id, add(sizes.get(id) ?? zero(), { min: min * share, gzip: gz * share }))
    }
  }
  return sizes
}

const round = (s: Size): Size => ({ min: Math.round(s.min), gzip: Math.round(s.gzip) })

/** Own and shared per documented component, and the shared modules counted once. */
function split(builds: Map<string, Map<string, Size>>) {
  const users = new Map<string, number>()
  for (const modules of builds.values()) {
    for (const id of modules.keys()) users.set(id, (users.get(id) ?? 0) + 1)
  }
  const components: Record<string, { own: Size; shared: Size; total: Size }> = {}
  const sharedModules = new Map<string, Size>()
  for (const component of COMPONENTS) {
    const modules = builds.get(component)
    if (!modules) continue
    let own = zero()
    let shared = zero()
    for (const [id, size] of modules) {
      if (users.get(id)! > 1) {
        shared = add(shared, size)
        // A module's bytes differ a little between builds (tree shaking); keep the largest.
        const seen = sharedModules.get(id)
        if (!seen || size.min > seen.min) sharedModules.set(id, size)
      } else own = add(own, size)
    }
    components[component] = {
      own: round(own),
      shared: round(shared),
      total: round(add(own, shared)),
    }
  }
  return { components, sharedChunks: round([...sharedModules.values()].reduce(add, zero())) }
}

interface Job {
  column: Column
  component: string
  file: string
}

/**
 * One subpath's build: its bytes, whether it holds a development message, and its modules when
 * it is documented.
 */
interface Measured {
  total: Size
  dev: boolean
  modules?: [string, Size][]
}

function sizeJobs(): Job[] {
  return columns.flatMap((column) =>
    subpaths(column.id === 'next-react' ? 'react-next' : column.id).map((component) => ({
      column,
      component,
      file: resolve(OUT, 'entries', column.id, `${component}.ts`),
    })),
  )
}

async function measureJob({ component, file }: Job, plugins: Plugin[]): Promise<Measured> {
  const chunks = await bundle(
    plugins,
    { [component]: file },
    resolve(OUT, 'out'),
    EXTERNAL,
  )
  return {
    total: chunks.reduce(
      (sum, c) => add(sum, { min: bytes(c.code), gzip: gzip(c.code) }),
      zero(),
    ),
    dev: chunks.some((c) => c.code.includes(DEV_PREFIX)),
    modules: COMPONENTS.includes(component) ? [...moduleSizes(chunks)] : undefined,
  }
}

let keptAngular: { plugins: Plugin[]; release: boolean } | undefined

/**
 * The Angular plugin compiles its whole program at the start of each build and drops it at the
 * end, and every build of a process compiles the same files: the process keeps the first
 * compilation for all its Angular builds, and its last build reports the diagnostics of every
 * file emitted and releases it.
 */
function angularKept(release: boolean): Plugin[] {
  if (!keptAngular) {
    const plugins = columns.find((c) => c.id === 'angular')!.plugins().flat() as Plugin[]
    const kept = { plugins, release: false }
    for (const plugin of plugins) {
      if (plugin.name !== '@analogjs/vite-plugin-angular') continue
      const buildStart = plugin.buildStart as (...args: unknown[]) => unknown
      const buildEnd = plugin.buildEnd as (...args: unknown[]) => unknown
      let compiled: unknown
      plugin.buildStart = function (this: unknown, ...args: unknown[]) {
        compiled ??= buildStart.apply(this, args)
        return compiled
      } as Plugin['buildStart']
      plugin.buildEnd = function (this: unknown, ...args: unknown[]) {
        if (kept.release) return buildEnd.apply(this, args)
      } as Plugin['buildEnd']
    }
    keptAngular = kept
  }
  keptAngular.release = release
  return keptAngular.plugins
}

const PRELOAD = resolve(ROOT, 'scripts/ui/lib/typescript6.bun.ts')
/**
 * A worker process holds about 3 GB with its Angular compilation and collects its garbage after
 * every build: one runs per 4 GB of memory.
 */
const WORKERS = Math.max(1, Math.min(availableParallelism(), Math.floor(totalmem() / 4e9)))

/**
 * Slice `k` of `n` is every `n`-th subpath from the `k`-th, bundled by a process of its own, one
 * slice per worker: each process compiles the Angular program once (`angularKept`), so more
 * slices would only compile it more often.
 */
async function measureInWorkers(jobs: Job[]): Promise<Measured[]> {
  const n = Math.min(WORKERS, jobs.length)
  const running = new Set<ChildProcess>()
  const run = (k: number) =>
    new Promise<Measured[]>((done, fail) => {
      const child = spawn(
        process.execPath,
        ['--preload', PRELOAD, fileURLToPath(import.meta.url), '--worker', `${k}/${n}`],
        { stdio: 'inherit' },
      )
      running.add(child)
      child.on('error', fail)
      child.on('close', (code, signal) => {
        running.delete(child)
        if (code === 0) done(JSON.parse(readFileSync(resolve(OUT, `worker-${k}.json`), 'utf8')))
        else fail(new Error(`size: slice ${k + 1} of ${n} exited with ${code ?? signal}`))
      })
    })
  const parts: Measured[][] = []
  let next = 0
  const lane = async () => {
    while (next < n) {
      const k = next++
      parts[k] = await run(k)
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(WORKERS, n) }, lane))
  } catch (error) {
    next = n
    for (const child of running) child.kill()
    throw error
  }
  return jobs.map((_, i) => parts[i % n][Math.floor(i / n)])
}

/**
 * Bundles every subpath of every adapter on its own (the budget, BN-182), then splits the
 * documented components into own and shared.
 */
export async function measureSizes() {
  rmSync(OUT, { recursive: true, force: true })
  // Write every entry file first: the Angular plugin reads the file list of tsconfig.json once.
  const jobs = sizeJobs()
  for (const { column, component, file } of jobs) {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, `export * from '${column.pkg}/${component}'\n`)
  }
  writeRuntimeEntries()

  const budget: Budget = {}
  const devMessages: string[] = []
  const builds = new Map<string, Map<string, Map<string, Size>>>()
  const measured = await measureInWorkers(jobs)
  for (const [i, { column, component }] of jobs.entries()) {
    const { total, dev, modules } = measured[i]
    if (dev) devMessages.push(`${column.id}/${component}`)
    budget[column.id] ??= {}
    budget[column.id][component] = total
    if (modules) {
      if (!builds.has(column.id)) builds.set(column.id, new Map())
      builds.get(column.id)!.set(component, new Map(modules))
    }
  }

  const result: Record<string, any> = {}
  for (const column of columns) {
    const { components, sharedChunks } = split(builds.get(column.id) ?? new Map())
    const missing = COMPONENTS.filter((c) => !components[c])
    if (missing.length) console.log(`size: ${column.label} has no ${missing.join(', ')}`)
    result[column.id] = { label: column.label, components, sharedChunks }
  }

  const runtime: Record<string, Size> = {}
  const rt = resolve(OUT, 'runtime')
  for (const [id, { plugins }] of Object.entries(runtimeEntries())) {
    const file = resolve(rt, `${id}.ts`)
    const chunks = await bundle(plugins, { [id]: file }, resolve(rt, `out-${id}`), undefined)
    runtime[id] = chunks.reduce(
      (sum, c) => add(sum, { min: bytes(c.code), gzip: gzip(c.code) }),
      zero(),
    )
  }

  writeFileSync(
    resolve(OUT, 'result.json'),
    JSON.stringify({ components: result, runtime }, null, 2),
  )
  writeFileSync(resolve(OUT, 'budget.json'), `${JSON.stringify(budget, null, 2)}\n`)
  return { sizes: { components: result, runtime }, budget, devMessages }
}

// --- Floor (BN-434) ----------------------------------------------------------------------------

/**
 * The floor of each framework: `floor/<framework>.tsx`, a Separator-shaped test primitive (one
 * slot, `role` and `aria-orientation`) through that framework's generic renderer, bundled as a
 * component is. Its ceiling is the floor measured at `c4c4a1790` (BN-632) with 0.5% of room, the
 * Separator targets of 2026-11-13 (React 2,349, Vue 2,138) having been accepted over by decision 84;
 * a rise that moves a floor past it is a decision to take, not a drift. A framework whose renderer
 * is not built yet has no entry. `kernel` (`floor/kernel.ts`) is the same primitive through the
 * kernel and `bindPart` alone. Angular's and the web's ceilings were raised to 12,800 and 12,500 B
 * when their elements began to take the nodes the server rendered (Angular's hydration keeps the
 * elements a part adds, the web's parts adopt the server's attributes): +406 and +226 B on a floor. Solid's was raised to
 * 11,100 B when a textarea's first line break began to survive the server's HTML: +32 B, counted here
 * because `isServer` stays external.
 */
const FLOORS: { column: string; file: string; ceiling: number }[] = [
  { column: 'next-react', file: 'react.tsx', ceiling: 10750 },
  { column: 'vue', file: 'vue.ts', ceiling: 11000 },
  { column: 'svelte', file: 'svelte.ts', ceiling: 11300 },
  { column: 'angular', file: 'angular.ts', ceiling: 12800 },
  { column: 'solid', file: 'solid.tsx', ceiling: 11100 },
  { column: 'web', file: 'web.ts', ceiling: 12500 },
]
const KERNEL_FLOOR = { file: 'kernel.ts', target: 1500 }

/** One floor entry: its min and gzip bytes, and whether it holds a development message. */
async function measureOne(plugins: Plugin[], file: string) {
  const chunks = await bundle(
    plugins,
    { floor: resolve(DIR, 'floor', file) },
    resolve(DIR, '.floor'),
    EXTERNAL,
  )
  const size = chunks.reduce(
    (sum, c) => add(sum, { min: bytes(c.code), gzip: gzip(c.code) }),
    zero(),
  )
  return { size, dev: chunks.some((c) => c.code.includes(DEV_PREFIX)) }
}

/** Bundles each framework's floor; returns the lines that fail (over the ceiling, a dev message). */
export async function measureFloor() {
  const failures: string[] = []
  console.log('Floor (a Separator-shaped primitive through the renderer, gzip):')
  const kernel = await measureOne([], KERNEL_FLOOR.file)
  console.log(
    `  floor · kernel + bindPart: ${kernel.size.gzip} B (${kernel.size.min} B min) ` +
      `(target ${KERNEL_FLOOR.target} B)`,
  )
  for (const { column, file, ceiling } of FLOORS) {
    if (!existsSync(resolve(DIR, 'floor', file))) {
      console.log(`  floor · ${column}: no renderer yet (ceiling ${ceiling} B)`)
      continue
    }
    const plugins = columns.find((c) => c.id === column)?.plugins ?? (() => [])
    const { size, dev } = await measureOne(plugins(), file)
    if (size.gzip > ceiling)
      failures.push(`floor · ${column}: ${size.gzip} B gzip over ${ceiling} B`)
    if (dev) failures.push(`floor · ${column}: a development message in production`)
    console.log(`  floor · ${column}: ${size.gzip} B (${size.min} B min) (ceiling ${ceiling} B)`)
  }
  for (const line of failures) console.log(`  OVER FLOOR ${line}`)
  return failures
}

// --- Budget (BN-182) --------------------------------------------------------------------------

const BASELINE_FILE = resolve(ROOT, 'scripts/ui/reports/size-baseline.json')
/** The growths over budget that a named decision accepted, by `<column>/<component>`. */
const ACCEPTED_FILE = resolve(ROOT, 'scripts/ui/reports/size-accepted.json')
/** A component whose gzip size grows by more than this fraction of its baseline fails. */
const BUDGET_GROWTH = 0.01

/** The adapters' subpaths: every `src/<component>/index.ts` (React's `types` has no code). */
function subpaths(dir: string) {
  const src = resolve(ROOT, 'packages', `ui-${dir === 'react-next' ? 'react' : dir}`, 'src')
  return readdirSync(src)
    .filter((name) => name !== 'types' && existsSync(resolve(src, name, 'index.ts')))
    .sort()
}

interface Accepted {
  decision: string
  from: number
  to: number
}

/**
 * Compares with `scripts/ui/reports/size-baseline.json`; returns the lines that fail the budget. With `save`
 * and `accept` (a decision number), the growths over budget are written into the baseline too and
 * recorded with that decision in `scripts/ui/reports/size-accepted.json`; they do not fail.
 */
export function checkBudget(
  budget: Budget,
  {
    save,
    accept,
    baselineFile = BASELINE_FILE,
    acceptedFile = ACCEPTED_FILE,
  }: { save: boolean; accept?: string; baselineFile?: string; acceptedFile?: string },
) {
  const baseline: Budget = existsSync(baselineFile)
    ? JSON.parse(readFileSync(baselineFile, 'utf8'))
    : {}
  const failures: string[] = []
  const accepted: Record<string, Accepted> = {}
  const changes: string[] = []
  for (const [column, components] of Object.entries(budget)) {
    for (const [component, size] of Object.entries(components)) {
      const base = baseline[column]?.[component]
      if (!base) {
        changes.push(`${column}/${component}: new, ${size.gzip} B gzip`)
        continue
      }
      const growth = (size.gzip - base.gzip) / base.gzip
      if (size.gzip === base.gzip) continue
      const line = `${column}/${component}: ${base.gzip} → ${size.gzip} B gzip (${growth >= 0 ? '+' : ''}${(growth * 100).toFixed(1)}%)`
      if (growth > BUDGET_GROWTH) {
        failures.push(line)
        accepted[`${column}/${component}`] = {
          decision: accept ?? '',
          from: base.gzip,
          to: size.gzip,
        }
      } else changes.push(line)
    }
  }
  for (const [column, components] of Object.entries(baseline)) {
    for (const component of Object.keys(components)) {
      if (!budget[column]?.[component]) changes.push(`${column}/${component}: removed`)
    }
  }
  const count = Object.values(budget).reduce((n, c) => n + Object.keys(c).length, 0)
  console.log(
    `Size budget: ${count} components, ${failures.length} over +${BUDGET_GROWTH * 100}% gzip, ${changes.length} other change(s) against ${relative(ROOT, baselineFile)}`,
  )
  for (const line of changes) console.log(`  ${line}`)
  for (const line of failures) console.log(`  OVER BUDGET ${line}`)
  if (save) {
    if (failures.length && !accept) {
      console.log(
        'Not saving the size baseline: components are over budget (--accept <decision> records them as accepted).',
      )
    } else {
      writeFileSync(baselineFile, `${JSON.stringify(budget, null, 2)}\n`)
      console.log(`Size baseline saved: ${relative(ROOT, baselineFile)}`)
      if (failures.length) {
        const before: Record<string, Accepted> = existsSync(acceptedFile)
          ? JSON.parse(readFileSync(acceptedFile, 'utf8'))
          : {}
        writeFileSync(acceptedFile, `${JSON.stringify({ ...before, ...accepted }, null, 2)}\n`)
        console.log(
          `${failures.length} growth(s) over budget accepted by decision ${accept}: ${relative(ROOT, acceptedFile)}`,
        )
        return []
      }
    }
  }
  return failures
}

const worker = process.argv.indexOf('--worker')
if (import.meta.main && worker !== -1) {
  const [k, n] = process.argv[worker + 1].split('/').map(Number)
  const measured: Measured[] = []
  const jobs = sizeJobs().filter((_, i) => i % n === k)
  const lastAngular = jobs.findLastIndex((job) => job.column.id === 'angular')
  for (const [i, job] of jobs.entries()) {
    const plugins =
      job.column.id === 'angular' ? angularKept(i === lastAngular) : job.column.plugins()
    measured.push(await measureJob(job, plugins))
    Bun.gc(true)
  }
  writeFileSync(resolve(OUT, `worker-${k}.json`), JSON.stringify(measured))
} else if (import.meta.main) {
  const { sizes } = await measureSizes()
  console.log(JSON.stringify(sizes, null, 2))
}
