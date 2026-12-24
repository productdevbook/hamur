/**
 * Bundles a neutral suite's test files, their setup files and the packages they import, so a
 * Chromium run loads a few files per test file instead of the whole library unbundled:
 *
 *   node scripts/ui/prebuilt/build.mts <vitest.neutral.config.mts> <out dir>
 *
 * It uses the suite's own Vite config, and `plugin.mts` serves the result. The files of
 * `needsDevServer` and `ALONE` stay on the dev server.
 */
import { createRequire } from 'node:module'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import type { Plugin } from 'vitest/config'
import { BREAKS } from './breaks.ts'
import { ALONE, needsDevServer } from './files.ts'
import { BASE, type Manifest } from './plugin.mts'

const ROOT = resolve(import.meta.dirname, '../../..')
const EXT = resolve(import.meta.dirname, 'ext')
const [configFile, out] = process.argv.slice(2)
if (!out) throw new Error('usage: build.mts <vitest.neutral.config.mts> <out dir>')
const dir = resolve(out)

// The Angular plugin emits nothing in a build it takes for a test run.
process.env.NODE_ENV = 'development'
delete process.env.VITEST
delete process.env.UI_PREBUILT
process.env.VITEST_ENV = 'chromium'

// Vitest's own Vite, which the dev server runs.
const vitestRequire = createRequire(createRequire(import.meta.url).resolve('vitest/package.json'))
const viteFile = vitestRequire.resolve('vite')
const { build, loadConfigFromFile } = (await import(viteFile)) as {
  build: (config: object) => Promise<unknown>
  loadConfigFromFile: (env: object, file: string) => Promise<{ config: any } | null>
}
const { glob } = await import(createRequire(viteFile).resolve('tinyglobby'))

const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' }, resolve(configFile))
const exported = loaded!.config
const config =
  typeof exported === 'function' ? await exported({ command: 'serve', mode: 'test' }) : exported

const files: string[] = (
  await glob(config.test.include, {
    cwd: config.root,
    ignore: config.test.exclude,
    absolute: true,
    dot: true,
    expandDirectories: false,
  })
).toSorted()
const alone = new Set(ALONE.map((file) => resolve(ROOT, file)))
const bundled = files.filter(
  (file) => !alone.has(file) && !needsDevServer(readFileSync(file, 'utf8')),
)
const slug = (file: string) => relative(ROOT, file).replace(/[^\w]+/g, '_')
const entries = Object.fromEntries(bundled.map((file) => [file, `t/${slug(file)}`]))
const setup = Object.fromEntries(
  (config.test.setupFiles as string[]).map((file) => [file, `s/${slug(file)}`]),
)

/** One copy of Vitest per page: the bundle imports the one the dev server serves. */
const VITEST: Record<string, string> = {
  vitest: 'vitest.mjs',
  'vitest/browser': 'vitest-browser.mjs',
}
const externalVitest: Plugin = {
  name: 'prebuilt-vitest',
  enforce: 'pre',
  resolveId(source) {
    if (VITEST[source]) return { id: `/@fs${join(EXT, VITEST[source])}`, external: 'absolute' }
    if (/^@?vitest(\/|$)/.test(source))
      throw new Error(`${source} is not in the bundle's list of Vitest imports (build.mts)`)
    return undefined
  },
}

// The dev server compiles Angular again for the files left to it unless it gets this output.
const compiled = new Map<string, string>()
const keepCompiled: Plugin = {
  name: 'prebuilt-compiled',
  transform(code, id) {
    if (/\/packages\/ui-angular\/[^?]*\.ts$/.test(id)) compiled.set(id, code)
    return undefined
  },
}

const breakName = process.env.UI_PREBUILT_BREAK
const toBreak = BREAKS.find((item) => item.name === breakName)
if (breakName && !toBreak) throw new Error(`no break is named "${breakName}" (breaks.ts)`)
let broken = false
const breakSource: Plugin = {
  name: 'prebuilt-break',
  transform(code, id) {
    if (!toBreak || id.split('?')[0] !== resolve(ROOT, toBreak.source)) return undefined
    const changed = toBreak.change(code)
    broken ||= changed !== code
    return { code: changed, map: null }
  },
}

function chunkOf(id: string) {
  if (id.startsWith('\0') && !id.includes('/packages/')) return 'lib'
  const path = id.split('?')[0]
  // Solid compiles a module a second time for the server.
  const server = id.includes('?bnssr') ? 'ssr-' : ''
  if (path.includes('/node_modules/')) return `${server}lib`
  const own = /\/packages\/(ui-\w+)\/(src|test)\/([^/]+)/.exec(path)
  if (own) return `${server}${own[1]}-${own[2]}-${own[3].replace(/\W+/g, '_')}`
  if (path.includes('/tests/ui/src/neutral/')) return `${server}neutral`
  if (path.includes('/tests/ui-upstream/react/test/')) return 'upstream-test'
  return null
}

rmSync(dir, { recursive: true, force: true })
mkdirSync(dir, { recursive: true })
await build({
  configFile: false,
  root: config.root,
  mode: 'test',
  base: BASE,
  logLevel: 'warn',
  plugins: [externalVitest, ...(config.plugins ?? []), breakSource, keepCompiled],
  resolve: config.resolve,
  oxc: config.oxc,
  define: {
    ...config.define,
    'import.meta.env.VITEST': '"true"',
    'process.env.VITEST': '"true"',
    'process.env.NODE_ENV': '"test"',
  },
  build: {
    outDir: dir,
    emptyOutDir: false,
    minify: false,
    target: 'esnext',
    modulePreload: false,
    cssMinify: false,
    assetsInlineLimit: 0,
    reportCompressedSize: false,
    chunkSizeWarningLimit: 1e6,
    rolldownOptions: {
      input: Object.fromEntries([
        ...Object.entries(entries).map(([file, name]) => [name, file]),
        ...Object.entries(setup).map(([file, name]) => [name, file]),
      ]),
      preserveEntrySignatures: false,
      onwarn() {},
      // Every module still runs what it does when it loads, as on the dev server. Tree shaking leaves
      // out a module whose exports are not used, and a source that breaks there would pass.
      treeshake: false,
      output: {
        entryFileNames: '[name].js',
        chunkFileNames: 'c/[name].js',
        strictExecutionOrder: true,
        keepNames: true,
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'common',
              priority: 10,
              minShareCount: Math.max(2, Math.round(bundled.length * 0.6)),
            },
            { name: chunkOf, priority: 1 },
          ],
        },
      },
    },
  },
})

if (toBreak && !broken) throw new Error(`${toBreak.source} has nothing to break any more`)

const withExtension = (names: Record<string, string>) =>
  Object.fromEntries(Object.entries(names).map(([file, name]) => [file, `${name}.js`]))
const manifest: Manifest = { files, entries: withExtension(entries), setup: withExtension(setup) }
writeFileSync(join(dir, 'compiled.json'), JSON.stringify(Object.fromEntries(compiled)))
writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest))
console.log(`${bundled.length} of ${files.length} test files bundled`)
process.exit(0)
