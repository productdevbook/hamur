/**
 * Installs the packed packages in a fresh Vite app per framework and checks that importing one
 * component by subpath bundles only what that component uses (BN-181).
 *
 *   bun scripts/ui/pack-check.ts [--frameworks react,vue,svelte,angular,solid] [--parts switch,dialog,select|all]
 *     [--skip-build] [--keep]
 *
 * 1. Builds core, dom and the four adapters (`bun run build`; `--skip-build` reuses `dist/`) and
 *    packs each `dist/` with `bun pm pack`.
 * 2. Per framework, a new app in the system temp directory installs the tarballs (`file:`, with
 *    `overrides` so the adapters' `@hamur/ui-core` and `/dom` resolve to them too), the
 *    framework and Vite, nothing from this workspace.
 * 3. Per part, `vite build` in library mode (framework external, minified) of an entry that
 *    re-exports `<adapter>/<part>`. A stats plugin records every module that contributes code.
 *
 * Solid (BN-208) resolves its `solid` condition here (`@solidjs/vite-plugin` compiles the shipped
 * sources), so it also checks the compiled builds: `./switch` bundled by a Vite build without the
 * Solid plugin (the `browser` build), and rendered in Node with `renderToString` (the `node` build).
 *
 * Fails when a module of `@hamur/*` is kept only for its side effects (it renders code but
 * none of its exports is used): that is what a barrel import or a missing `sideEffects: false`
 * does, and how another component's code ends up in the bundle. Also fails when a module of
 * another component's folder contributes code that the part's own folder does not import.
 * Prints the gzip size of each part's bundle and the modules in it.
 */
import { withTypescript6 } from './lib/sources'
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const ROOT = resolve(import.meta.dirname, '../..')
process.env.NODE_OPTIONS = withTypescript6()
const WORK = join(tmpdir(), 'hamur-pack-check')

function arg(name: string, fallback: string) {
  const i = process.argv.indexOf(`--${name}`)
  return i === -1 ? fallback : (process.argv[i + 1] ?? fallback)
}
const flag = (name: string) => process.argv.includes(`--${name}`)

const version = (dir: string, name: string) =>
  JSON.parse(readFileSync(resolve(ROOT, dir, 'node_modules', name, 'package.json'), 'utf8'))
    .version as string

interface Framework {
  id: string
  pkg: string
  dir: string
  deps: Record<string, string>
  devDeps: Record<string, string>
  external: string
  config: string
  /** Folder of `dist/` that holds the modules the app bundles (Solid: `source`, its `solid` build). */
  codeDir?: string
}

const PERF = 'scripts/ui/perf'
const frameworks: Framework[] = [
  {
    id: 'react',
    pkg: '@hamur/ui-react',
    dir: 'packages/ui-react',
    deps: {
      react: version('packages/ui-react', 'react'),
      'react-dom': version('packages/ui-react', 'react-dom'),
    },
    devDeps: {},
    external: '/^react($|\\/)|^react-dom($|\\/)/',
    config: '',
  },
  {
    id: 'vue',
    pkg: '@hamur/ui-vue',
    dir: 'packages/ui-vue',
    deps: { vue: version('packages/ui-vue', 'vue') },
    devDeps: {},
    external: '/^vue($|\\/)|^@vue\\//',
    config: '',
  },
  {
    id: 'svelte',
    pkg: '@hamur/ui-svelte',
    dir: 'packages/ui-svelte',
    deps: { svelte: version('packages/ui-svelte', 'svelte') },
    devDeps: { '@sveltejs/vite-plugin-svelte': version(PERF, '@sveltejs/vite-plugin-svelte') },
    external: '/^svelte($|\\/)/',
    config: `import { svelte } from '@sveltejs/vite-plugin-svelte'\nplugins.push(svelte())\n`,
  },
  {
    id: 'angular',
    pkg: '@hamur/ui-angular',
    dir: 'packages/ui-angular',
    deps: {
      '@angular/core': version('packages/ui-angular', '@angular/core'),
      '@angular/common': version('packages/ui-angular', '@angular/common'),
      '@angular/compiler': version('packages/ui-angular', '@angular/compiler'),
      '@angular/platform-browser': version('packages/ui-angular', '@angular/platform-browser'),
      rxjs: version('packages/ui-angular', 'rxjs'),
      tslib: '^2.3.0',
    },
    devDeps: {
      '@analogjs/vite-plugin-angular': version(PERF, '@analogjs/vite-plugin-angular'),
      '@angular/build': version(PERF, '@angular/build'),
      '@angular/compiler-cli': version('packages/ui-angular', '@angular/compiler-cli'),
      typescript: '~6.0.3',
    },
    external: '/^@angular\\/|^rxjs($|\\/)|^tslib$/',
    config: `import angular from '@analogjs/vite-plugin-angular'\nplugins.push(angular({ jit: false, tsconfig: 'tsconfig.json' }))\n`,
  },
  {
    id: 'solid',
    pkg: '@hamur/ui-solid',
    dir: 'packages/ui-solid',
    deps: {
      'solid-js': version('packages/ui-solid', 'solid-js'),
      '@solidjs/web': version('packages/ui-solid', '@solidjs/web'),
    },
    devDeps: { '@solidjs/vite-plugin': version('packages/ui-solid', '@solidjs/vite-plugin') },
    external: '/^solid-js($|\\/)|^@solidjs\\//',
    config: `import solid from '@solidjs/vite-plugin'\nplugins.push(solid())\n`,
    codeDir: 'source',
  },
]
const CORE = [
  { pkg: '@hamur/ui-core', dir: 'packages/ui-core' },
  { pkg: '@hamur/ui-dom', dir: 'packages/ui-dom' },
]

const selected = arg('frameworks', frameworks.map((f) => f.id).join(',')).split(',')
const run = frameworks.filter((f) => selected.includes(f.id))

function sh(command: string, args: string[], cwd: string) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, NODE_ENV: 'production' },
  })
  if (result.status !== 0) {
    throw new Error(
      `${command} ${args.join(' ')} (in ${cwd}) failed:\n${result.stdout}\n${result.stderr}`,
    )
  }
  return result.stdout
}

const started = Date.now()
rmSync(WORK, { recursive: true, force: true })
const tarballs = join(WORK, 'tarballs')
mkdirSync(tarballs, { recursive: true })
const tarball: Record<string, string> = {}
for (const { pkg, dir } of [...CORE, ...run]) {
  if (!flag('skip-build')) sh('bun', ['run', 'build'], resolve(ROOT, dir))
  const out = sh(
    'bun',
    ['pm', 'pack', '--destination', tarballs, '--quiet'],
    resolve(ROOT, dir, 'dist'),
  )
  const file = out.trim().split('\n').pop()!.trim()
  tarball[pkg] = file.startsWith('/') ? file : join(tarballs, file)
  if (!existsSync(tarball[pkg])) throw new Error(`${pkg}: no tarball at ${tarball[pkg]}`)
}
console.log(`built and packed in ${Math.round((Date.now() - started) / 1000)}s`)

/** Component folders of an adapter (its subpaths), read from the packed manifest's files. */
function components(fw: Framework) {
  if (fw.id === 'angular') {
    const exports = JSON.parse(
      readFileSync(resolve(ROOT, fw.dir, 'dist/package.json'), 'utf8'),
    ).exports
    return Object.keys(exports)
      .filter((k) => k.startsWith('./') && k !== './package.json' && k !== './internals')
      .map((k) => k.slice(2))
  }
  const dist = resolve(ROOT, fw.dir, 'dist', fw.codeDir ?? '')
  return readdirSync(dist).filter((name) => existsSync(join(dist, name, 'index.js')))
}

/**
 * Folders the part's files import, transitively: relative imports between files of the
 * adapter (Angular: imports of its other entry points).
 */
function reachableFolders(fw: Framework, part: string) {
  const dist = resolve(ROOT, fw.dir, 'dist')
  const folders = new Set<string>([part])
  if (fw.id === 'angular') {
    const queue = [part]
    while (queue.length) {
      const entry = queue.pop()!
      const text = readFileSync(join(dist, 'fesm2022', `hamur-ui-angular-${entry}.mjs`), 'utf8')
      for (const [, other] of text.matchAll(/["']@hamur\/ui-angular\/([\w-]+)["']/g)) {
        if (!folders.has(other)) {
          folders.add(other)
          queue.push(other)
        }
      }
    }
    return folders
  }
  const code = resolve(dist, fw.codeDir ?? '')
  const seen = new Set<string>()
  const queue = [join(code, part, 'index.js')]
  while (queue.length) {
    const file = queue.pop()!
    if (seen.has(file)) continue
    seen.add(file)
    const folder = file.slice(code.length + 1).split('/')
    if (folder.length > 1) folders.add(folder[0])
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(
      /(?:from|import)\s*["'](\.[^"']*)["']/g,
    )) {
      const base = resolve(file, '..', spec)
      const target = ['', '.js', '/index.js']
        .map((ext) => base + ext)
        .find((f) => existsSync(f) && statSync(f).isFile())
      if (target && /\.(jsx?|svelte)$/.test(target)) queue.push(target)
    }
  }
  return folders
}

/** `<app>/node_modules/@hamur/ui-vue/x.js` → `@hamur/ui-vue/x.js`. */
const local = (id: string) => id.replace(/^.*\/node_modules\/(@hamur\/[\w-]+)\//, '$1/')

const STATS_PLUGIN = `
const stats = {
  name: 'pack-check-stats',
  generateBundle(_options, bundle) {
    const modules = []
    for (const chunk of Object.values(bundle)) {
      if (chunk.type !== 'chunk') continue
      for (const [id, m] of Object.entries(chunk.modules)) {
        modules.push({ id, length: m.renderedLength, exports: m.renderedExports ?? null })
      }
    }
    writeFileSync('stats.json', JSON.stringify(modules))
  },
}
`

interface Row {
  framework: string
  part: string
  min: number
  gzip: number
  modules: number
  problems: string[]
}
const rows: Row[] = []

for (const fw of run) {
  const app = join(WORK, fw.id)
  mkdirSync(app, { recursive: true })
  const overrides = Object.fromEntries(CORE.map(({ pkg }) => [pkg, `file:${tarball[pkg]}`]))
  writeFileSync(
    join(app, 'package.json'),
    `${JSON.stringify(
      {
        name: `pack-check-${fw.id}`,
        private: true,
        type: 'module',
        dependencies: { [fw.pkg]: `file:${tarball[fw.pkg]}`, ...overrides, ...fw.deps },
        devDependencies: { vite: version(PERF, 'vite'), ...fw.devDeps },
        overrides,
      },
      null,
      2,
    )}\n`,
  )
  if (fw.id === 'angular') {
    writeFileSync(
      join(app, 'tsconfig.json'),
      `${JSON.stringify({ compilerOptions: { target: 'es2022', module: 'esnext', moduleResolution: 'bundler', strict: true, skipLibCheck: true, experimentalDecorators: true }, include: ['entries/*.ts'] }, null, 2)}\n`,
    )
  }
  const installStarted = Date.now()
  sh('bun', ['install', '--no-save'], app)
  console.log(`${fw.id}: installed in ${Math.round((Date.now() - installStarted) / 1000)}s`)

  const all = components(fw)
  const parts =
    arg('parts', 'switch,dialog,select') === 'all'
      ? all
      : arg('parts', 'switch,dialog,select').split(',')
  mkdirSync(join(app, 'entries'), { recursive: true })
  for (const part of parts) {
    if (!all.includes(part)) throw new Error(`${fw.pkg} has no subpath ./${part}`)
    writeFileSync(join(app, 'entries', `${part}.ts`), `export * from '${fw.pkg}/${part}'\n`)
  }
  for (const part of parts) {
    writeFileSync(
      join(app, 'vite.config.mjs'),
      `import { writeFileSync } from 'node:fs'\nconst plugins = []\n${fw.config}${STATS_PLUGIN}plugins.push(stats)\n` +
        `export default {\n  logLevel: 'warn',\n  plugins,\n  define: { 'process.env.NODE_ENV': '"production"' },\n` +
        `  build: {\n    outDir: 'out/${part}',\n    emptyOutDir: true,\n    minify: true,\n` +
        `    lib: { entry: 'entries/${part}.ts', formats: ['es'], fileName: 'index' },\n` +
        `    rollupOptions: { external: ${fw.external} },\n  },\n}\n`,
    )
    rmSync(join(app, 'stats.json'), { force: true })
    sh(join(app, 'node_modules/.bin/vite'), ['build'], app)
    const outDir = join(app, 'out', part)
    const code = readdirSync(outDir)
      .filter((f) => f.endsWith('.js'))
      .map((f) => readFileSync(join(outDir, f), 'utf8'))
      .join('\n')
    const modules = (
      JSON.parse(readFileSync(join(app, 'stats.json'), 'utf8')) as {
        id: string
        length: number
        exports: string[] | null
      }[]
    ).filter((m) => m.length > 0 && m.id.includes('/node_modules/@hamur/'))

    const problems: string[] = []
    if (modules.some((m) => !m.exports)) throw new Error('the bundler reported no renderedExports')
    const allowed = reachableFolders(fw, part)
    for (const m of modules) {
      const name = local(m.id)
      // Solid: the app's compiler must have built the shipped sources (the `solid` condition).
      if (fw.codeDir && name.startsWith(`${fw.pkg}/`)) {
        const dir = name.split('/')[2]
        if (dir !== fw.codeDir && dir !== 'vendor') {
          problems.push(`${name}: resolved outside ${fw.codeDir}/ (the ${fw.id} condition)`)
        }
      }
      // Kept for side effects: it renders code, yet nothing imports any of its exports.
      if (m.exports && m.exports.length === 0 && !name.endsWith(`/${part}/index.js`)) {
        problems.push(`${name}: ${m.length} bytes kept with no export used (side effects)`)
      }
      const folder = name.startsWith(`${fw.pkg}/`)
        ? fw.id === 'angular'
          ? name.match(/hamur-ui-angular-([\w-]+)\.mjs$/)?.[1]
          : name.split('/')[fw.codeDir && name.split('/')[2] === fw.codeDir ? 3 : 2]
        : undefined
      if (folder && all.includes(folder) && !allowed.has(folder)) {
        problems.push(`${name}: code of ./${folder}, which ./${part} does not import`)
      }
    }
    rows.push({
      framework: fw.id,
      part,
      min: Buffer.byteLength(code),
      gzip: gzipSync(code, { level: 9 }).length,
      modules: modules.length,
      problems,
    })
    const byPackage = new Map<string, number>()
    for (const m of modules) {
      const name = local(m.id).split('/').slice(0, 2).join('/')
      byPackage.set(name, (byPackage.get(name) ?? 0) + 1)
    }
    console.log(
      `${fw.id}/${part}: ${(rows.at(-1)!.gzip / 1024).toFixed(1)} kB gzip, modules ${[...byPackage].map(([p, n]) => `${p} ${n}`).join(', ')}${problems.length ? `, ${problems.length} problem(s)` : ''}`,
    )
    if (flag('verbose')) for (const m of modules) console.log(`    ${local(m.id)} ${m.length}`)
  }
  if (fw.id === 'solid') solidCompiledBuilds(fw, app)
}

/**
 * The compiled Solid builds, which an app without a Solid compiler resolves: `./switch` bundled
 * by Vite without the Solid plugin must come from `browser/` and hold no JSX; rendered in Node
 * (the `node` condition, `server/`) with `renderToString`, it must give the root's markup.
 */
function solidCompiledBuilds(fw: Framework, app: string) {
  const problems: string[] = []
  writeFileSync(
    join(app, 'vite.browser.config.mjs'),
    `import { writeFileSync } from 'node:fs'\nconst plugins = []\n${STATS_PLUGIN}plugins.push(stats)\n` +
      `export default {\n  logLevel: 'warn',\n  plugins,\n  define: { 'process.env.NODE_ENV': '"production"' },\n` +
      `  build: {\n    outDir: 'out/browser-switch',\n    emptyOutDir: true,\n    minify: false,\n` +
      `    lib: { entry: 'entries/switch.ts', formats: ['es'], fileName: 'index' },\n` +
      `    rollupOptions: { external: ${fw.external} },\n  },\n}\n`,
  )
  writeFileSync(join(app, 'entries', 'switch.ts'), `export * from '${fw.pkg}/switch'\n`)
  rmSync(join(app, 'stats.json'), { force: true })
  sh(join(app, 'node_modules/.bin/vite'), ['build', '--config', 'vite.browser.config.mjs'], app)
  const ids = (JSON.parse(readFileSync(join(app, 'stats.json'), 'utf8')) as { id: string }[])
    .map((m) => local(m.id))
    .filter((id) => id.startsWith(`${fw.pkg}/`))
  const outside = ids.filter((id) => !/^[^/]+\/[^/]+\/(browser|vendor)\//.test(id))
  if (ids.length === 0 || outside.length > 0) {
    problems.push(
      `without the Solid plugin, ./switch did not resolve to browser/: ${outside.join(', ')}`,
    )
  }
  const code = readFileSync(join(app, 'out/browser-switch/index.js'), 'utf8')
  // JSX left in the output is a syntax error for Node.
  const parsed = spawnSync('node', ['--check', 'out/browser-switch/index.js'], { cwd: app })
  if (parsed.status !== 0) problems.push(`the browser build of ./switch is not plain JavaScript`)
  writeFileSync(
    join(app, 'ssr.mjs'),
    `import { createComponent, renderToString } from '@solidjs/web'\n` +
      `import { Switch } from '${fw.pkg}/switch'\n` +
      `console.log(renderToString(() => createComponent(Switch.Root, { defaultChecked: true, get children() { return createComponent(Switch.Thumb, {}) } })))\n`,
  )
  const html = sh('node', ['ssr.mjs'], app).trim()
  if (!/role="switch"/.test(html) || !/aria-checked="true"/.test(html) || !/<span/.test(html)) {
    problems.push(`renderToString of ./switch gave unexpected markup: ${html}`)
  }
  rows.push({
    framework: fw.id,
    part: 'switch (browser, ssr)',
    min: Buffer.byteLength(code),
    gzip: gzipSync(code, { level: 9 }).length,
    modules: ids.length,
    problems,
  })
  console.log(
    `solid/switch compiled builds: browser ${ids.length} modules; renderToString ${html.slice(0, 120)}${problems.length ? `, ${problems.length} problem(s)` : ''}`,
  )
}

console.log('\n| Framework | Subpath | min (kB) | gzip (kB) | Modules | Result |')
console.log('| --- | --- | --- | --- | --- | --- |')
for (const row of rows) {
  console.log(
    `| ${row.framework} | ${row.part} | ${(row.min / 1024).toFixed(1)} | ${(row.gzip / 1024).toFixed(1)} | ${row.modules} | ${row.problems.length ? 'FAIL' : 'ok'} |`,
  )
}
for (const row of rows)
  for (const problem of row.problems) console.log(`FAIL ${row.framework}/${row.part}: ${problem}`)
console.log(`\n${rows.length} builds, ${Math.round((Date.now() - started) / 1000)}s`)
if (!flag('keep')) rmSync(WORK, { recursive: true, force: true })
process.exitCode = rows.some((row) => row.problems.length) ? 1 : 0
