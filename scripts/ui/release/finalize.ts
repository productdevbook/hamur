/**
 * Turns a package's build output (`dist/`) into the directory that gets packed:
 *
 *   bun ../../scripts/release/finalize.ts        (run from the package, after its build)
 *
 * 1. Vendors `@hamur/ui-utils`. The ports import upstream's utils from this workspace, which is
 *    ahead of upstream's published `@base-ui/utils` and whose React hook modules import `react` (Vue,
 *    Svelte and Angular apps have none). Every `@hamur/ui-utils/<module>` the output imports is
 *    bundled into `dist/vendor/utils/<module>.js` (and `.d.ts` when a declaration refers to it),
 *    keeping only the names the package imports, and the imports are rewritten to relative paths.
 * 2. Writes `dist/package.json`: workspace versions resolved, `@hamur/ui-utils` replaced by the
 *    third-party packages the vendored code imports, `exports` mapped from `src` to the output.
 *    ng-packagr writes its own manifest (one export per secondary entry point); it is completed
 *    instead.
 *    Solid gets one entry per build under its conditions (`mapSolidExports`), and its compiled
 *    builds are checked against the runtime's exports.
 * 3. Copies `LICENSE`, `NOTICE`, `README.md` and `CHANGELOG.md`.
 */
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
  copyFileSync,
} from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { build } from 'tsdown'
import { droppedEntries } from './side-effects'

const ROOT = resolve(import.meta.dirname, '../../..')
const UTILS = resolve(ROOT, 'packages/ui-utils')
const pkgDir = process.cwd()
const dist = resolve(pkgDir, 'dist')
const pkg = JSON.parse(readFileSync(resolve(pkgDir, 'package.json'), 'utf8'))
const utilsPkg = JSON.parse(readFileSync(resolve(UTILS, 'package.json'), 'utf8'))
const isAngular = existsSync(resolve(pkgDir, 'ng-package.json'))
// Solid ships three builds (`packages/ui-solid/tsdown.config.ts`): `source/`, `browser/`, `server/`.
const isSolid = Boolean(pkg.exports?.['.']?.solid)

if (!existsSync(dist)) throw new Error(`${pkg.name}: no dist/, run the build first`)

const CODE = /\.(m?jsx?|svelte)$/
const TYPES = /\.d\.m?ts$/
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = join(dir, name)
    if (name === 'node_modules') return []
    return statSync(file).isDirectory() ? walk(file) : [file]
  })
}

// `import { a, b as c } from '@hamur/ui-utils/x'`, `import type {…}`, `export {…} from`, `import * as`.
const SPECIFIER =
  /(import|export)\s+(type\s+)?(\{[^}]*\}|\*\s+as\s+\w+|\*)\s*from\s*(['"])@hamur\/ui-utils\/([\w/-]+)\4/g
const SIDE_EFFECT = /import\s*(['"])@hamur\/ui-utils\/([\w/-]+)\1/g

const files = walk(dist).filter(
  (file) => (CODE.test(file) || TYPES.test(file)) && !file.startsWith(join(dist, 'vendor')),
)
/** module → names the code imports (values) and names the declarations refer to (types). */
const used = new Map<string, { values: Set<string>; types: Set<string>; all: boolean }>()
for (const file of files) {
  const text = readFileSync(file, 'utf8')
  const isTypes = TYPES.test(file)
  for (const match of text.matchAll(SPECIFIER)) {
    const [, , typeOnly, clause, , mod] = match
    const entry = used.get(mod) ?? { values: new Set(), types: new Set(), all: false }
    used.set(mod, entry)
    if (clause.startsWith('*')) {
      entry.all = true
      continue
    }
    for (const part of clause.slice(1, -1).split(',')) {
      const spec = part.trim()
      if (!spec) continue
      const inlineType = spec.startsWith('type ')
      const name = spec
        .replace(/^type\s+/, '')
        .split(/\s+as\s+/)[0]
        .trim()
      ;(isTypes || typeOnly || inlineType ? entry.types : entry.values).add(name)
    }
  }
  if (SIDE_EFFECT.test(text))
    throw new Error(`${relative(pkgDir, file)}: side-effect import of @hamur/ui-utils`)
}

const vendorDir = resolve(dist, 'vendor/utils')
const vendorDeps: Record<string, string> = {}
if (used.size > 0) {
  rmSync(vendorDir, { recursive: true, force: true })
  const tmp = mkdtempSync(join(tmpdir(), 'hamur-vendor-'))
  const entries: Record<string, string> = {}
  for (const [mod, { values, types, all }] of used) {
    const source = resolve(UTILS, 'src', mod)
    const typeNames = [...types].filter((name) => !values.has(name))
    const file = resolve(tmp, `${mod.replace(/\//g, '__')}.ts`)
    writeFileSync(
      file,
      all
        ? `export * from '${source}'\n`
        : `export { ${[...values].join(', ')} } from '${source}'\nexport type { ${typeNames.join(', ')} } from '${source}'\n`,
    )
    entries[mod] = file
  }
  await build({
    config: false,
    cwd: UTILS,
    entry: entries,
    outDir: vendorDir,
    format: 'esm',
    platform: 'neutral',
    target: 'es2022',
    clean: false,
    sourcemap: false,
    // `cwd` is the utils package, which is CommonJS by default: keep the `.js` the imports name.
    outExtensions: () => ({ js: '.js', dts: '.d.ts' }),
    hash: false,
    logLevel: 'warn',
    tsconfig: resolve(UTILS, 'tsconfig.build.json'),
    dts: { sourcemap: false, tsconfig: resolve(UTILS, 'tsconfig.build.json') },
    // Only the names the package imports are kept, so a React hook next to a plain helper (for
    // example `useTimeout` next to `Timeout`) goes away with its `react` import.
    treeshake: { moduleSideEffects: (_id: string, external: boolean) => !external },
    deps: {
      onlyBundle: false,
      neverBundle: (id: string) => {
        if (id.startsWith('.') || id.startsWith('/') || id.startsWith('#') || id.startsWith('\0'))
          return false
        return true
      },
    },
    outputOptions: { chunkFileNames: '_chunks/[name].js' },
  } as Parameters<typeof build>[0])
  rmSync(tmp, { recursive: true, force: true })

  // Point the imports at the vendored files.
  for (const file of files) {
    const text = readFileSync(file, 'utf8')
    const next = text.replace(/(['"])@hamur\/ui-utils\/([\w/-]+)\1/g, (_m, quote, mod) => {
      let path = relative(dirname(file), resolve(vendorDir, `${mod}.js`))
      if (!path.startsWith('.')) path = `./${path}`
      return `${quote}${path}${quote}`
    })
    if (next !== text) writeFileSync(file, next)
  }
  // A declaration may name a vendored module that has no `.d.ts` (none of its types are exported).
  for (const mod of used.keys()) {
    if (!existsSync(resolve(vendorDir, `${mod}.d.ts`))) {
      throw new Error(`${pkg.name}: vendor/utils/${mod}.d.ts was not generated`)
    }
  }
}

// What the vendored code still imports must be installable by the package's users.
if (existsSync(vendorDir)) {
  const peers = Object.keys(pkg.peerDependencies ?? {})
  const imported = new Set<string>()
  for (const file of walk(vendorDir).filter((f) => f.endsWith('.js'))) {
    for (const m of readFileSync(file, 'utf8').matchAll(
      /(?:from|import)\s*["']([^."'][^"']*)["']/g,
    )) {
      const id = m[1]
      imported.add(id.startsWith('@') ? id.split('/').slice(0, 2).join('/') : id.split('/')[0])
    }
  }
  for (const name of imported) {
    if (peers.includes(name)) continue
    const range = utilsPkg.dependencies?.[name] ?? pkg.dependencies?.[name]
    if (!range) {
      throw new Error(
        `${pkg.name}: the vendored @hamur/ui-utils code imports '${name}', which is neither a dependency of @hamur/ui-utils nor a peer of this package`,
      )
    }
    vendorDeps[name] = range
  }
}

// --- Manifest -------------------------------------------------------------------------------

function workspaceVersion(name: string) {
  for (const dir of readdirSync(resolve(ROOT, 'packages'))) {
    const file = resolve(ROOT, 'packages', dir, 'package.json')
    if (!existsSync(file)) continue
    const other = JSON.parse(readFileSync(file, 'utf8'))
    if (other.name === name) return other.version as string
  }
  throw new Error(`${pkg.name}: workspace package ${name} not found`)
}

function resolveDeps(deps: Record<string, string> | undefined) {
  if (!deps) return undefined
  const out: Record<string, string> = {}
  for (const [name, range] of Object.entries(deps)) {
    if (name === '@hamur/ui-utils') continue
    // A peer the workspace also lists as a dependency (Solid's runtime) stays a peer only.
    if (pkg.peerDependencies?.[name]) continue
    out[name] = range.startsWith('workspace:') ? workspaceVersion(name) : range
  }
  return out
}

const map = (path: string, ext: string) => path.replace(/^\.\/src\//, './').replace(/\.tsx?$/, ext)

/** `./src/x.ts` → `./x.js`, `./src/*\/index.ts` → `./*\/index.js`, with types (and `svelte`). */
function mapExports(exports: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(exports)) {
    const source = typeof value === 'string' ? value : (value as Record<string, string>).default
    const entry: Record<string, string> = { types: map(source, '.d.ts') }
    if (pkg.svelte) entry.svelte = map(source, '.js')
    entry.default = map(source, '.js')
    out[key] = entry
  }
  out['./package.json'] = './package.json'
  return out
}

/**
 * Solid: `./src/x.ts` → the `solid` condition gets `./source/x.js` (JSX preserved), the server
 * conditions `./server/x.js`, `browser` and `default` `./browser/x.js`, `types` `./browser/x.d.ts`.
 * The condition order is `@solidjs/web`'s (`worker`, `browser`, `deno`, `node`), so a resolver
 * that sets both `browser` and `node` picks the same build of this package as of the runtime.
 */
function mapSolidExports(exports: Record<string, unknown>) {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(exports)) {
    const source = (value as Record<string, string>).solid
    // A subpath's entry module has no JSX (an `index.ts` that re-exports the parts); a `.tsx`
    // entry would be `.jsx` in `source/`, which one wildcard target cannot say for every match.
    if (!source.endsWith('.ts')) throw new Error(`${pkg.name}: export ${key} is not a .ts module`)
    if (key.includes('*')) {
      const [dir] = source.replace(/^\.\/src\//, '').split('*')
      for (const name of readdirSync(resolve(pkgDir, 'src', dir))) {
        if (existsSync(resolve(pkgDir, 'src', dir, name, 'index.tsx')))
          throw new Error(`${pkg.name}: src/${dir}${name}/index.tsx: entry modules must be .ts`)
      }
    }
    const at = (folder: string, ext: string) => map(source, ext).replace(/^\.\//, `./${folder}/`)
    const server = at('server', '.js')
    out[key] = {
      types: at('browser', '.d.ts'),
      solid: at('source', '.js'),
      worker: server,
      browser: at('browser', '.js'),
      deno: server,
      node: server,
      default: at('browser', '.js'),
    }
  }
  out['./package.json'] = './package.json'
  return out
}

/**
 * Solid: every name the compiled builds import from `solid-js` or `@solidjs/web` must be an
 * export of the runtime build the same conditions resolve (`browser` for `browser/`, `node` for
 * `server/`); the compiler and the runtime are separate packages at the same release candidate.
 */
function checkSolidRuntimeNames() {
  const runtime = ['solid-js', '@solidjs/web']
  for (const [folder, condition] of [
    ['browser', 'browser'],
    ['server', 'node'],
  ] as const) {
    const script = `Promise.all(${JSON.stringify(runtime)}.map((id) => import(id).then((m) => Object.keys(m)))).then((k) => console.log(JSON.stringify(k)))`
    const result = spawnSync(
      // Node, not Bun: the check is about how Node resolves the runtime's conditions.
      'node',
      [`--conditions=${condition}`, '--input-type=module', '-e', script],
      { cwd: pkgDir, encoding: 'utf8' },
    )
    if (result.status !== 0) throw new Error(`${pkg.name}: ${result.stderr}`)
    const exported = JSON.parse(result.stdout) as string[][]
    const missing = new Set<string>()
    for (const file of walk(resolve(dist, folder)).filter((f) => f.endsWith('.js'))) {
      const text = readFileSync(file, 'utf8')
      runtime.forEach((id, i) => {
        const pattern = new RegExp(`import\\s*\\{([^}]*)\\}\\s*from\\s*["']${id}["']`, 'g')
        for (const m of text.matchAll(pattern)) {
          for (const part of m[1].split(',')) {
            const name = part.trim().split(/\s+as\s+/)[0]
            if (name && !exported[i].includes(name))
              missing.add(`${id}: ${name} (${relative(dist, file)})`)
          }
        }
      })
    }
    if (missing.size > 0) {
      throw new Error(
        `${pkg.name}: ${folder}/ imports names the ${condition} build of the runtime does not export: ${[...missing].join(', ')}`,
      )
    }
  }
}

/** `./src/x/index.ts` → `./x/index.js`, once per build for Solid. */
function mapSideEffects(sideEffects: false | string[] = false) {
  if (!sideEffects) return false
  const paths = sideEffects.flatMap((path) => {
    const output = map(path, '.js')
    return isSolid
      ? ['source', 'browser', 'server'].map((folder) => output.replace('./', `./${folder}/`))
      : output
  })
  return [...new Set(paths)]
}

const KEEP = [
  'name',
  'version',
  'description',
  'private',
  'license',
  'author',
  'repository',
  'homepage',
  'bugs',
  'keywords',
  'type',
  'engines',
]
let manifest: Record<string, unknown>
if (isAngular) {
  // ng-packagr's manifest: its `exports`, `module`, `typings` and `sideEffects` stay.
  manifest = JSON.parse(readFileSync(resolve(dist, 'package.json'), 'utf8'))
  delete manifest.scripts
  delete manifest.devDependencies
  manifest.publishConfig = pkg.publishConfig
  // ng-packagr keeps the source manifest's own `exports`; the workspace ones point at `src/`.
  const exports = manifest.exports as Record<string, unknown>
  for (const [key, value] of Object.entries(exports)) {
    if (typeof value === 'string' && value.startsWith('./src/')) delete exports[key]
  }
} else {
  manifest = {}
  for (const key of KEEP) if (pkg[key] !== undefined) manifest[key] = pkg[key]
  manifest.sideEffects = mapSideEffects(pkg.sideEffects)
  if (pkg.publishConfig) manifest.publishConfig = pkg.publishConfig
  if (pkg.svelte) manifest.svelte = './index.js'
  manifest.exports = isSolid ? mapSolidExports(pkg.exports) : mapExports(pkg.exports)
}
manifest.dependencies = {
  ...resolveDeps(isAngular ? (manifest.dependencies as Record<string, string>) : undefined),
  ...resolveDeps(pkg.dependencies),
  ...vendorDeps,
}
if (pkg.peerDependencies) manifest.peerDependencies = pkg.peerDependencies
if (pkg.peerDependenciesMeta) manifest.peerDependenciesMeta = pkg.peerDependenciesMeta

// Every package the output imports must be installed with it: a dependency, a peer or itself.
const declared = new Set([
  pkg.name,
  ...Object.keys(manifest.dependencies as object),
  ...Object.keys(pkg.peerDependencies ?? {}),
])
const undeclared = new Map<string, string>()
for (const file of walk(dist).filter((f) => CODE.test(f))) {
  for (const m of readFileSync(file, 'utf8').matchAll(
    /(?:^|[\s;])(?:import|export)\s*(?:[^'";]*?\sfrom\s*)?["']([^."'/][^"']*)["']/g,
  )) {
    const id = m[1]
    const name = id.startsWith('@') ? id.split('/').slice(0, 2).join('/') : id.split('/')[0]
    if (!declared.has(name)) undeclared.set(name, relative(dist, file))
  }
}
if (undeclared.size > 0) {
  throw new Error(
    `${pkg.name}: the output imports packages it does not declare: ${[...undeclared].map(([name, file]) => `${name} (${file})`).join(', ')}`,
  )
}
if (isSolid) checkSolidRuntimeNames()
manifest.files = readdirSync(dist)
  .filter((name) => !['package.json', 'README.md', 'LICENSE', 'NOTICE', 'CHANGELOG.md'].includes(name) && !name.endsWith('.tsbuildinfo') && !name.startsWith('.'))
  .sort()
writeFileSync(resolve(dist, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`)

const dropped = await droppedEntries(dist, manifest.exports as Record<string, string>)
if (dropped.length > 0) {
  throw new Error(
    `${pkg.name}: an app's bundler drops the top-level calls of ${dropped.join(', ')}, so what they enable does nothing in its build: list the entries' sources in the package's sideEffects`,
  )
}

for (const name of ['LICENSE', 'NOTICE', 'README.md', 'CHANGELOG.md']) {
  if (existsSync(resolve(pkgDir, name))) copyFileSync(resolve(pkgDir, name), resolve(dist, name))
}
console.log(
  `${pkg.name}: dist/ ready (vendored @hamur/ui-utils: ${[...used.keys()].sort().join(', ') || 'none'})`,
)
