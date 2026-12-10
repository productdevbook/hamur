import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { columnKey, differing, testKey, WEB_ONLY_LAYER_FILES } from './reuse'
import { reuseCell, reuseLines } from './reuse-report'

const ADAPTERS = ['vue', 'svelte', 'angular', 'solid', 'web']
const SUITE_PACKAGE: Record<string, string> = {
  core: 'core',
  dom: 'dom',
  vue: 'vue',
  svelte: 'svelte',
  angular: 'angular',
  solid: 'solid',
  web: 'web',
  'react-next-upstream': 'react-next',
  'neutral-vue': 'vue',
  'neutral-svelte': 'svelte',
  'neutral-angular': 'angular',
  'neutral-solid': 'solid',
  'neutral-web': 'web',
}
const dirs: string[] = []
after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
})

function write(root: string, file: string, text: string) {
  mkdirSync(dirname(resolve(root, file)), { recursive: true })
  writeFileSync(resolve(root, file), text)
}

/** A repository with the packages' layout, each file holding its own path. */
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'reuse-'))
  dirs.push(root)
  const manifest = (name: string, workspace: string[], dev: string[] = []) =>
    JSON.stringify({
      name,
      dependencies: Object.fromEntries(workspace.map((dep) => [dep, 'workspace:*'])),
      devDependencies: Object.fromEntries(dev.map((dep) => [dep, 'workspace:*'])),
    })
  write(root, 'packages/ui-core/package.json', manifest('@hamur/ui-core', []))
  write(root, 'packages/ui-utils/package.json', manifest('@hamur/ui-utils', []))
  write(root, 'packages/ui-dom/package.json', manifest('@hamur/ui-dom', ['@hamur/ui-core']))
  write(root, 'tests/ui-upstream/react/package.json', manifest('@base-ui/react', ['@hamur/ui-utils']))
  write(root, 'tests/ui/package.json', manifest('@hamur/ui-behavior-tests', []))
  write(
    root,
    'packages/ui-react/package.json',
    manifest(
      '@hamur/ui-react',
      ['@hamur/ui-core', '@hamur/ui-dom', '@hamur/ui-utils', '@base-ui/react'],
      ['@hamur/ui-behavior-tests'],
    ),
  )
  for (const pkg of ADAPTERS)
    write(
      root,
      `packages/${pkg}/package.json`,
      manifest(
        `@hamur/ui-${pkg}`,
        ['@hamur/ui-core', '@hamur/ui-dom', '@hamur/ui-utils'],
        ['@hamur/ui-behavior-tests'],
      ),
    )
  for (const pkg of [
    ...ADAPTERS,
    'core',
    'dom',
    'utils',
    'react',
    'react-next',
    'behavior-tests',
  ]) {
    for (const file of [
      'src/button/index.ts',
      'test/button.test.ts',
      'vitest.config.mts',
      'vitest.neutral.config.mts',
      'tsdown.config.ts',
      'src/button/Button.test.ts',
    ])
      write(root, `packages/${pkg}/${file}`, `${pkg}/${file}\n`)
  }
  write(root, 'tests/ui-upstream/react/test/x.ts', 'react test\n')
  for (const file of [
    'src/neutral/index.ts',
    'src/neutral/test-utils.ts',
    'src/neutral/web-adapter.ts',
    'src/neutral/web-jsdom-internals.ts',
    'src/button/button.test.tsx',
  ])
    write(root, `tests/ui/${file}`, `layer ${file}\n`)
  for (const file of [
    'index.html',
    'src/main.ts',
    'src/isolated.ts',
    'src/options.ts',
    'src/scenarios.ts',
    'src/ReactDemo.tsx',
    'src/libNext.ts',
    'src/libUpstream.ts',
    'src/VueDemo.ts',
    'src/SvelteDemo.ts',
    'src/SvelteDemo.svelte',
    'src/SvelteToast.svelte',
    'src/AngularDemo.ts',
    'src/SolidDemo.tsx',
    'src/WebDemo.ts',
  ])
    write(root, `playground/compare/${file}`, `compare ${file}\n`)
  for (const file of ['bun.lock', 'vitest.config.mts', 'scripts/ui/vitest.shared.mts', 'test/setupVitest.ts'])
    write(root, file, `root ${file}\n`)
  write(root, 'scripts/ui/release/finalize.ts', 'release\n')
  write(root, 'tsconfig.base.json', '{}\n')
  write(root, 'scripts/ui/parity/browser.js', 'browser\n')
  write(root, 'scripts/ui/parity/stability.ts', 'stability\n')
  spawnSync('git', ['init', '-q'], { cwd: root })
  spawnSync('git', ['add', '-A'], { cwd: root })
  return root
}

function testKeys(root: string) {
  return Object.fromEntries(
    Object.entries(SUITE_PACKAGE).map(([suite, pkg]) => [
      suite,
      testKey(root, {
        suite,
        pkg,
        buildCommand: ['bun', 'run', 'build'],
        env: 'jsdom',
        files: 'every file',
        version: '1',
      }),
    ]),
  )
}

const parityKeys = (root: string) =>
  Object.fromEntries(
    [
      'next-react',
      'next-react#2',
      'next-vue',
      'next-svelte',
      'next-angular',
      'next-solid',
      'next-web',
    ].map((column) => [
      column,
      columnKey(
        root,
        column,
        ['browser.js', 'stability.ts'].map((file) => resolve(root, 'scripts/ui/parity', file)),
        'runColumn',
      ),
    ]),
  )

/** The suites whose key changed when `edit` ran. */
function rerun(edit: (root: string) => void) {
  const root = fixture()
  const before = testKeys(root)
  edit(root)
  const after = testKeys(root)
  const reran = Object.keys(before).filter((suite) => differing(before[suite], after[suite]).length)
  // oxlint-disable-next-line unicorn/no-array-sort -- a new array; `toSorted` is not in ES2021
  return reran.sort()
}

function rerunColumns(edit: (root: string) => void) {
  const root = fixture()
  const before = parityKeys(root)
  edit(root)
  const after = parityKeys(root)
  return Object.keys(before).filter((column) => before[column] !== after[column])
}

const append = (file: string) => (root: string) =>
  write(root, file, `${readFileSync(resolve(root, file), 'utf8')}// changed\n`)

test('an unchanged tree gives the same keys', () => {
  const root = fixture()
  assert.deepEqual(testKeys(root), testKeys(root))
  assert.deepEqual(parityKeys(root), parityKeys(root))
})

test('a one-line change in a framework source reruns that framework only', () => {
  assert.deepEqual(rerun(append('packages/ui-vue/src/button/index.ts')), ['neutral-vue', 'vue'])
  assert.deepEqual(rerun(append('packages/ui-web/src/button/index.ts')), ['neutral-web', 'web'])
})

test('a change to its build configuration reruns that framework only', () => {
  assert.deepEqual(rerun(append('packages/ui-svelte/tsdown.config.ts')), ['neutral-svelte', 'svelte'])
})

test('a change to the build recipe reruns every framework', () => {
  assert.equal(
    rerun(append('scripts/ui/release/finalize.ts')).length,
    Object.keys(SUITE_PACKAGE).length,
  )
})

test('a neutral test of the layer reruns the neutral suites and the frameworks that load it', () => {
  const reran = rerun(append('tests/ui/src/button/button.test.tsx'))
  for (const suite of [
    'neutral-vue',
    'neutral-svelte',
    'neutral-angular',
    'neutral-solid',
    'neutral-web',
    'vue',
    'web',
  ])
    assert.ok(reran.includes(suite), suite)
  assert.ok(!reran.includes('core'))
  assert.ok(!reran.includes('dom'))
})

test('the layer files every adapter loads rerun every neutral suite', () => {
  const reran = rerun(append('tests/ui/src/neutral/test-utils.ts'))
  for (const suite of [
    'neutral-vue',
    'neutral-svelte',
    'neutral-angular',
    'neutral-solid',
    'neutral-web',
  ])
    assert.ok(reran.includes(suite), suite)
})

test('a framework adapter file reruns its neutral suite only', () => {
  assert.deepEqual(rerun(append('packages/ui-angular/vitest.neutral.config.mts')), [
    'angular',
    'neutral-angular',
  ])
})

test('the web adapter reruns the web suites only', () => {
  const reran = rerun(append('tests/ui/src/neutral/web-adapter.ts'))
  assert.deepEqual(reran, ['neutral-web', 'web'])
  assert.deepEqual(rerun(append('tests/ui/src/neutral/web-jsdom-internals.ts')), [
    'neutral-web',
    'web',
  ])
})

test('a change to core reruns every suite that runs it', () => {
  const reran = rerun(append('packages/ui-core/src/button/index.ts'))
  for (const suite of Object.keys(SUITE_PACKAGE)) assert.ok(reran.includes(suite), suite)
})

test('a change to a test of one framework leaves the others', () => {
  assert.deepEqual(rerun(append('packages/ui-solid/test/button.test.ts')), ['neutral-solid', 'solid'])
})

test('a changed lockfile, test setup or runtime config reruns everything', () => {
  for (const file of ['bun.lock', 'test/setupVitest.ts', 'scripts/ui/vitest.shared.mts'])
    assert.equal(rerun(append(file)).length, Object.keys(SUITE_PACKAGE).length, file)
})

test('a process with another file list or env misses', () => {
  const root = fixture()
  const key = (env: string, files: string) =>
    testKey(root, { suite: 'vue', pkg: 'vue', env, files, version: '1' })
  assert.deepEqual(differing(key('jsdom', 'a'), key('jsdom', 'a')), [])
  assert.deepEqual(differing(key('jsdom', 'a'), key('chromium', 'a')), ['env'])
  assert.deepEqual(differing(key('jsdom', 'a'), key('jsdom', 'b')), ['files'])
  assert.deepEqual(differing(undefined, key('jsdom', 'a')), ['no saved result'])
})

test('a web-only change reruns the web rows and keeps the five other frameworks', () => {
  const reran = rerun((root) => {
    append('packages/ui-web/src/button/index.ts')(root)
    append('packages/ui-web/test/button.test.ts')(root)
    append('tests/ui/src/neutral/web-adapter.ts')(root)
  })
  assert.deepEqual(reran, ['neutral-web', 'web'])
  const columns = rerunColumns((root) => {
    append('packages/ui-web/src/button/index.ts')(root)
    append('playground/compare/src/WebDemo.ts')(root)
  })
  assert.deepEqual(columns, ['next-web'])
})

test('a parity column reruns for its package, its demo or the shared page, and no other', () => {
  assert.deepEqual(rerunColumns(append('packages/ui-vue/src/button/index.ts')), ['next-vue'])
  assert.deepEqual(rerunColumns(append('playground/compare/src/SvelteToast.svelte')), [
    'next-svelte',
  ])
  assert.deepEqual(rerunColumns(append('packages/ui-react/src/button/index.ts')), [
    'next-react',
    'next-react#2',
  ])
  assert.deepEqual(rerunColumns(append('tests/ui-upstream/react/src/button/index.ts')), [
    'next-react',
    'next-react#2',
  ])
  const all = rerunColumns(append('packages/ui-dom/src/button/index.ts'))
  assert.equal(all.length, 7)
  assert.equal(rerunColumns(append('playground/compare/src/options.ts')).length, 7)
  assert.equal(rerunColumns(append('bun.lock')).length, 7)
  assert.equal(rerunColumns(append('scripts/ui/parity/stability.ts')).length, 7)
})

test('a parity column ignores tests and the five-column page', () => {
  assert.deepEqual(rerunColumns(append('packages/ui-vue/src/button/Button.test.ts')), [])
  assert.deepEqual(rerunColumns(append('playground/compare/src/main.ts')), [])
})

test('only the web package names the web-only layer files', () => {
  const root = resolve(import.meta.dirname, '../../..')
  const found: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (/\.(m?[jt]sx?)$/.test(entry.name)) {
        const text = readFileSync(path, 'utf8')
        if (/web-adapter|web-jsdom-internals/.test(text)) found.push(path.slice(root.length + 1))
      }
    }
  }
  walk(resolve(root, 'packages'))
  for (const file of found)
    assert.ok(
      file.startsWith('packages/ui-web/') || WEB_ONLY_LAYER_FILES.includes(file),
      `${file} names a web-only layer file: leave it in the other suites' keys or load it from web alone`,
    )
})

test('reuse lines of a step show the keys and count what was reused', () => {
  const output = [
    'reuse vue/jsdom#1: hit (key 0123456789ab)',
    'reuse svelte/jsdom: miss (src)',
    'reuse parity chromium next-react: 3 of 4 runs reused (key abcdef012345)',
    'reuse parity chromium next-web: 0 of 4 runs reused (key 111111111111)',
  ].join('\n')
  const lines = reuseLines(output)
  assert.deepEqual(lines, [
    'vue/jsdom#1 [0123456789ab]',
    'chromium next-react: 3 of 4 runs reused [abcdef012345]',
  ])
  assert.equal(reuseCell(lines), '1 processes, 3 column runs')
  assert.equal(reuseCell([]), '-')
})
