/**
 * Reuse of green results whose inputs did not change (BN-709): the store and the keys of
 * `test-all --reuse` and `parity --reuse`, which `verify.ts --tier change` turns on. The push and
 * milestone tiers, the full CI runs and the WebKit dispatch never pass the flag, so they neither
 * read nor write the store.
 *
 * The store is a directory, `node_modules/.cache/verify-reuse` (`VERIFY_REUSE_DIR` names another),
 * with one JSON file per entry (`<kind>/<id>.json`: `{ key, value }`), so two directories merge by
 * copying files, which is how `ns-sp.sh` and the Actions cache carry it between machines. An entry
 * is used only when its key equals the key of the run at hand; a stale or foreign file only misses.
 * Only a passing, non-flaky result is written.
 *
 * What the keys hash is described at `testKey` and `columnKey`. Both err on the side of a miss:
 * a key that is too wide costs a run, one that is too narrow would pass a change nothing ran.
 */
import { spawnSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { isTestFile, ROOT, sha } from './sources'
import { createHash } from 'node:crypto'

/** Bump to make every saved entry miss. */
export const REUSE_VERSION = '1'

export const reuseDir = () =>
  resolve(process.env.VERIFY_REUSE_DIR ?? resolve(ROOT, 'node_modules/.cache/verify-reuse'))

const fileOf = (kind: string, id: string) =>
  resolve(
    reuseDir(),
    kind,
    `${id.replace(/[^\w.-]+/g, '_')}-${createHash('sha256').update(id).digest('hex').slice(0, 8)}.json`,
  )

/** The 12 hex digits a table shows for a key. */
export const shortKey = (key: unknown) =>
  sha(typeof key === 'string' ? key : JSON.stringify(key)).slice(0, 12)

interface Entry<T> {
  key: unknown
  value: T
}

export function readEntry<T>(kind: string, id: string): Entry<T> | undefined {
  try {
    return JSON.parse(readFileSync(fileOf(kind, id), 'utf8')) as Entry<T>
  } catch {
    // A file cut short (a run killed while writing) is the same as none.
    return undefined
  }
}

export function writeEntry<T>(kind: string, id: string, key: unknown, value: T) {
  const file = fileOf(kind, id)
  mkdirSync(dirname(file), { recursive: true })
  // Through a temporary file, so a run killed while writing leaves the old entry whole.
  const temporary = `${file}.${process.pid}.tmp`
  writeFileSync(temporary, JSON.stringify({ key, value }))
  renameSync(temporary, file)
}

/** The git-tracked (or would-be tracked) files under `paths` (pathspecs from `root`), sorted. */
export function listTracked(root: string, paths: string[]) {
  if (!paths.length) return []
  const listed = spawnSync('git', ['ls-files', '-co', '--exclude-standard', '--', ...paths], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  }).stdout
  // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
  return [...new Set(listed.split('\n').filter(Boolean))].sort()
}

/** The hash of the files' paths and contents, `skip` and the test files `tests: false` left out. */
export function pathsHash(
  root: string,
  paths: string[],
  { skip = [], tests = true }: { skip?: string[]; tests?: boolean } = {},
) {
  const hasher = createHash('sha256')
  for (const file of listTracked(root, paths)) {
    if (skip.includes(file) || (!tests && isTestFile(file))) continue
    hasher.update(file)
    hasher.update('\0')
    const full = resolve(root, file)
    hasher.update(existsSync(full) ? readFileSync(full) : '(missing)')
    hasher.update('\0')
  }
  return hasher.digest('hex')
}

/** The workspace package folders `dir` depends on, transitively, `dir` left out. */
export function workspaceDeps(root: string, dir: string) {
  const dirs = new Map<string, string>()
  const manifests = new Map<string, Record<string, Record<string, string>>>()
  for (const entry of readdirSync(resolve(root, 'packages'))) {
    const file = resolve(root, 'packages', entry, 'package.json')
    if (!existsSync(file)) continue
    const pkg = JSON.parse(readFileSync(file, 'utf8'))
    dirs.set(pkg.name, `packages/${entry}`)
    manifests.set(`packages/${entry}`, pkg)
  }
  const reached = new Set<string>()
  const visit = (at: string) => {
    if (reached.has(at)) return
    reached.add(at)
    const pkg = manifests.get(at) ?? {}
    for (const field of ['dependencies', 'peerDependencies', 'devDependencies'])
      for (const [dep, range] of Object.entries(pkg[field] ?? {}))
        if (String(range).startsWith('workspace:') && dirs.has(dep)) visit(dirs.get(dep)!)
  }
  visit(dir)
  reached.delete(dir)
  return [...reached]
}

/**
 * Files of the neutral layer only the web suite loads (`packages/ui-web/vitest.neutral.config.mts`'s
 * `adapterFile` and what it imports). The other suites' keys leave them out, so a change to the
 * web adapter does not rerun Vue, Svelte, Angular and Solid; `reuse.test.ts` checks that nothing
 * but the web package and `web-adapter.ts` itself names them.
 */
export const WEB_ONLY_LAYER_FILES = [
  'tests/ui/src/neutral/web-adapter.ts',
  'tests/ui/src/neutral/web-jsdom-internals.ts',
]

/**
 * The hash of a package build's inputs (BN-343), what `test-all` skips an unchanged build on and
 * `testKey`'s `build` group. The inputs are the files git tracks or would track (so generated
 * folders such as Angular's `ng-entries/` are left out) among:
 * - the package's `src/` and the files at its root but the `vitest*` configs (`package.json`, the
 *   build configs `tsdown.config.ts`, `tsconfig*.json`, `ng-package.json`, README, LICENSE);
 * - the `src/` and `package.json` of every workspace package it depends on, transitively;
 * - what the build runs and extends: `scripts/ui/release/`, `tsconfig.base.json`, `bun.lock`;
 * and the build's command.
 */
export function buildInputHash(
  root: string,
  cwd: string,
  command: string[],
  { skip = [] }: { skip?: string[] } = {},
) {
  const reached = [cwd, ...workspaceDeps(root, cwd)]
  const paths = [
    ...reached.flatMap((dir) => [`${dir}/src`, `${dir}/package.json`]),
    'scripts/ui/release',
    'tsconfig.base.json',
    'bun.lock',
  ]
  const own = readdirSync(resolve(root, cwd), { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.name.startsWith('vitest'))
    .map((entry) => `${cwd}/${entry.name}`)
  // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
  const files = [...new Set([...listTracked(root, paths), ...own])]
    .filter((file) => !skip.includes(file))
    .sort()
  const hasher = createHash('sha256')
  hasher.update(command.join(' '))
  hasher.update('\0')
  hasher.update(
    sha(
      ...files.flatMap((file) => [
        file,
        existsSync(resolve(root, file)) ? readFileSync(resolve(root, file)) : '(missing)',
      ]),
    ),
  )
  return hasher.digest('hex')
}

export interface TestKeyInput {
  /** The suite (`vue`, `neutral-web`, `react-next-upstream`...). */
  suite: string
  /** The package folder name the suite tests (`SUITE_PACKAGES[suite][0]`). */
  pkg: string
  /** The package's build command (`buildInputHash`'s inputs are the `build` group); none for a check row. */
  buildCommand?: string[]
  /** The suite's env and the narrowed run's env vars. */
  env: string
  /** The process's file list and shard. */
  files: string
  /** Bumped by the caller's own cache version. */
  version: string
}

/**
 * The hash of each input group of a `test-all` process, `<P>` being the suite's package:
 * - `src`: `packages/<P>/src`; `tests`: `packages/<P>/test`;
 * - `base`: the `src` of every workspace package `<P>` depends on, transitively;
 * - `upstream`: `tests/ui-upstream/react/src` and `test`, for the mirror and neutral suites;
 * - `behavior-tests`: the neutral layer, for the suites that load it (the web adapter's files only
 *   for the web suites);
 * - `configs`: the Vitest configs, `package.json` and `tsconfig*.json` of `<P>`, the root Vitest
 *   config and setup (and upstream's, for the mirror and neutral suites);
 * - `shared`: `scripts/ui/vitest.shared.mts`; `lockfiles`: `bun.lock` and `pnpm-lock.yaml`;
 * - `build`: the inputs of `<P>`'s build (sources of it and of its dependencies, the build configs,
 *   `scripts/ui/release`, `tsconfig.base.json`). The tests load sources through the packages' exports,
 *   never `dist`, so `dist` is a function of this group and a hash of the folder itself would only
 *   differ with whether the build happened to run on this machine;
 * - `env`, `files`, `version`; `runtime`: Node/Bun and the platform.
 */
export function testKey(root: string, input: TestKeyInput): Record<string, string> {
  const dir = `packages/${input.pkg}`
  const deps = workspaceDeps(root, dir)
  const upstreamish =
    input.suite === 'react-next-upstream' ||
    input.suite.startsWith('neutral-') ||
    deps.includes('tests/ui-upstream/react')
  const neutral = input.suite.startsWith('neutral-') || deps.includes('tests/ui')
  const webSuite = input.pkg === 'web'
  return {
    src: pathsHash(root, [`${dir}/src`]),
    tests: pathsHash(root, [`${dir}/test`]),
    base: pathsHash(
      root,
      deps
        .filter((d) => d !== 'tests/ui-upstream/react' && d !== 'tests/ui')
        .map((d) => `${d}/src`),
    ),
    upstream: upstreamish ? pathsHash(root, ['tests/ui-upstream/react/src', 'tests/ui-upstream/react/test']) : '',
    'behavior-tests': neutral
      ? pathsHash(root, ['tests/ui'], {
          skip: webSuite ? [] : WEB_ONLY_LAYER_FILES,
        })
      : '',
    configs: pathsHash(root, [
      `:(glob)${dir}/vitest*.mts`,
      `${dir}/package.json`,
      `:(glob)${dir}/tsconfig*.json`,
      'vitest.config.mts',
      'test/setupVitest.ts',
      ...(upstreamish ? ['tests/ui-upstream/react/vitest.config.mts', 'tests/ui-upstream/react/package.json'] : []),
    ]),
    shared: pathsHash(root, ['scripts/ui/vitest.shared.mts']),
    lockfiles: pathsHash(root, ['bun.lock', 'pnpm-lock.yaml']),
    build: input.buildCommand
      ? buildInputHash(root, dir, input.buildCommand, {
          skip: webSuite ? [] : WEB_ONLY_LAYER_FILES,
        })
      : '',
    env: sha(input.env),
    files: sha(input.files),
    runtime: sha(process.version, process.versions.bun ?? '', process.platform, process.arch),
    version: `${REUSE_VERSION}.${input.version}`,
  }
}

/** The groups of `now` that differ from `saved`, in the order of `now`; all when nothing was saved. */
export function differing(saved: Record<string, string> | undefined, now: Record<string, string>) {
  if (!saved) return ['no saved result']
  return Object.keys(now).filter((group) => saved[group] !== now[group])
}

/** The compare page's file or files each parity column loads besides the shared ones. */
const COLUMN_DEMOS: Record<string, string[]> = {
  'next-react': ['ReactDemo.tsx', 'libNext.ts', 'libUpstream.ts'],
  'next-vue': ['VueDemo.ts'],
  'next-svelte': ['SvelteDemo.ts', 'SvelteDemo.svelte', 'SvelteToast.svelte'],
  'next-angular': ['AngularDemo.ts'],
  'next-solid': ['SolidDemo.tsx'],
  'next-web': ['WebDemo.ts'],
}
/** The packages a column's page runs, over core, dom and utils which every column has. */
const COLUMN_PACKAGES: Record<string, string[]> = {
  'next-react': ['react-next', 'react'],
  'next-vue': ['vue'],
  'next-svelte': ['svelte'],
  'next-angular': ['angular'],
  'next-solid': ['solid'],
  'next-web': ['web'],
}
const SHARED_PACKAGES = ['core', 'dom', 'utils']
/** Pages of the five-column view; the isolated page the runs load needs neither. */
const FIVE_COLUMN_PAGE = ['index.html', 'src/main.ts']

/**
 * The hash of everything one parity column's run depends on besides the scenario and the browser:
 * - the column's packages (`COLUMN_PACKAGES`, `SHARED_PACKAGES` and what they depend on): sources
 *   (tests left out), `package.json` and `tsconfig*.json`;
 * - the compare page's files but the other columns' demos and the five-column page, plus the
 *   column's own demo files (`COLUMN_DEMOS`);
 * - the lockfiles and the files that record a run (`recorder`: `browser.js`, `stability.ts`) and
 *   the runner's text (`runner`, `runColumn.toString()`).
 */
export function columnKey(root: string, column: string, recorder: string[], runner: string) {
  const own = column.replace('#2', '')
  if (!COLUMN_PACKAGES[own]) throw new Error(`columnKey: no column ${column}`)
  const dirs = new Set<string>()
  for (const pkg of [...COLUMN_PACKAGES[own], ...SHARED_PACKAGES]) {
    dirs.add(`packages/${pkg}`)
    for (const dep of workspaceDeps(root, `packages/${pkg}`)) dirs.add(dep)
  }
  const sources = [...dirs].sort()
  const demos = new Set(Object.values(COLUMN_DEMOS).flat())
  const compare = listTracked(root, ['playground/compare']).filter((file) => {
    const rel = relative('playground/compare', file)
    if (FIVE_COLUMN_PAGE.includes(rel)) return false
    const name = rel.replace(/^src\//, '')
    return !demos.has(name) || COLUMN_DEMOS[own].includes(name)
  })
  return sha(
    REUSE_VERSION,
    own,
    ...sources.flatMap((dir) => [
      pathsHash(root, [`${dir}/src`], { tests: false }),
      pathsHash(root, [`${dir}/package.json`, `:(glob)${dir}/tsconfig*.json`]),
    ]),
    pathsHash(root, compare),
    pathsHash(root, ['bun.lock', 'pnpm-lock.yaml']),
    sha(...recorder.map((file) => readFileSync(file))),
    runner,
  )
}
