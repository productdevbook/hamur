import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { createGraph, graph, type Reach } from './affected'

const root = mkdtempSync(join(tmpdir(), 'affected-'))
after(() => rmSync(root, { recursive: true, force: true }))

const write = (path: string, text: string) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}
for (const [dir, name] of [
  ['ui-core', '@hamur/ui-core'],
  ['ui-dom', '@hamur/ui-dom'],
  ['ui-vue', '@hamur/ui-vue'],
  ['ui-svelte', '@hamur/ui-svelte'],
])
  write(`packages/${dir}/package.json`, JSON.stringify({ name }))

const CORE_STATE = `export interface Host { read(): number }
function helper() { return 1 }
export function createState() { return helper() }
export function createOther() { return 2 }
`
write('packages/ui-core/src/state.ts', CORE_STATE)
write('packages/ui-core/src/store.ts', `export const store = 1\n`)
write('packages/ui-core/src/index.ts', `export * from './state'\nexport * from './store'\n`)
write('packages/ui-dom/src/popups/animations.ts', `export function animate() { return 1 }\n`)
write('packages/ui-dom/src/popups/unused.ts', `export function unused() { return 1 }\n`)
// The adapter's internals barrel: each export used by one component.
write(
  'packages/ui-vue/src/internals.ts',
  `import { createState, createOther } from '@hamur/ui-core'
export function useState() { return createState() }
export function useOther() { return createOther() }
export { store } from '@hamur/ui-core'
`,
)
write(
  'packages/ui-vue/src/combobox/root.ts',
  `import { useState } from '../internals'\nexport const ComboboxRoot = () => useState()\n`,
)
write('packages/ui-vue/src/combobox/index.ts', `export * as Combobox from './root'\n`)
write(
  'packages/ui-vue/src/autocomplete/root.ts',
  `import { ComboboxRoot } from '../combobox/root'\nexport const AutocompleteRoot = ComboboxRoot\n`,
)
write(
  'packages/ui-vue/src/switch/root.ts',
  `import { useOther } from '../internals'\nexport const SwitchRoot = () => useOther()\n`,
)
write(
  'packages/ui-vue/src/dialog/root.ts',
  `import { animate } from '@hamur/ui-dom/popups/animations'
import type { Host } from '@hamur/ui-core'
export const DialogRoot = (host: Host) => animate()
`,
)
write(
  'packages/ui-vue/src/orphan.ts',
  `// Nothing imports this file.\nexport const orphan = 1\nregister(orphan)\n`,
)
write(
  'packages/ui-vue/test/combobox.test.ts',
  `import { Combobox } from '../src/combobox'\ntest('x', () => Combobox)\n`,
)
write(
  'packages/ui-vue/test/switch.test.ts',
  `import { SwitchRoot } from '../src/switch/root'\ntest('x', () => SwitchRoot)\n`,
)
write(
  'packages/ui-svelte/src/switch/SwitchRoot.svelte',
  `<script lang="ts">\n  import { createOther } from '@hamur/ui-core'\n  const value = createOther()\n</script>\n<span>{value}</span>\n`,
)
write(
  'packages/ui-svelte/src/switch/index.ts',
  `export { default as SwitchRoot } from './SwitchRoot.svelte'\n`,
)
write(
  'packages/ui-svelte/src/tabs/root.ts',
  `import { store } from '@hamur/ui-core'\nimport('../switch/index')\nexport const TabsRoot = store\n`,
)

const IDS = ['combobox', 'autocomplete', 'switch', 'dialog', 'tabs']
const g = createGraph(root)
/** `pkg/id` of each component a change reaches. */
const ids = (reach: Reach) =>
  reach.components
    .map((hit) => `${hit.pkg}/${hit.id}`)
    // oxlint-disable-next-line unicorn/no-array-sort
    .sort()
const change = (path: string, before: string | undefined) => g.reach(path, before, IDS)

test('a changed export of a barrel reaches only the files that import that export', () => {
  const before = CORE_STATE.replace('return helper()', 'return helper() + 1')
  const reach = change('packages/ui-core/src/state.ts', before)
  assert.deepEqual(reach.exports, ['createState'])
  assert.deepEqual(ids(reach), ['vue/autocomplete', 'vue/combobox'])
  assert.deepEqual(reach.components.find((hit) => hit.id === 'combobox')!.chain, [
    'packages/ui-core/src/state.ts#createState',
    'packages/ui-core/src/index.ts#createState',
    'packages/ui-vue/src/internals.ts#useState',
    'packages/ui-vue/src/combobox/root.ts',
  ])
  assert.deepEqual(
    reach.tests.map((t) => t.file),
    ['packages/ui-vue/test/combobox.test.ts'],
  )
})

test('a change inside a helper reaches the exports that use it, and only those', () => {
  const before = CORE_STATE.replace(
    'function helper() { return 1 }',
    'function helper() { return 0 }',
  )
  assert.deepEqual(change('packages/ui-core/src/state.ts', before).exports, ['createState'])
})

test('the other export of the same file reaches the other components, through .svelte files too', () => {
  const before = CORE_STATE.replace('return 2', 'return 3')
  const reach = change('packages/ui-core/src/state.ts', before)
  // svelte/tabs: `import('../switch/index')`.
  assert.deepEqual(ids(reach), ['svelte/switch', 'svelte/tabs', 'vue/switch'])
  assert.deepEqual(
    reach.tests.map((t) => t.file),
    ['packages/ui-vue/test/switch.test.ts'],
  )
})

test('a type export reaches its type importers', () => {
  const before = CORE_STATE.replace('read(): number', 'read(): string')
  assert.deepEqual(ids(change('packages/ui-core/src/state.ts', before)), ['vue/dialog'])
})

test('a comment before a statement changes nothing', () => {
  const before = CORE_STATE.replace('function helper', '/** Old words. */\nfunction helper')
  const reach = change('packages/ui-core/src/state.ts', before)
  assert.deepEqual(reach.exports, [])
  assert.deepEqual(ids(reach), [])
})

test('a file nothing imports selects nothing, even when its effect changes', () => {
  const reach = change('packages/ui-vue/src/orphan.ts', `export const orphan = 0\nregister(orphan)\n`)
  assert.deepEqual(ids(reach), [])
  assert.deepEqual(reach.tests, [])
})

test('a dom popups file reaches the components that import it by subpath', () => {
  const reach = change('packages/ui-dom/src/popups/animations.ts', `export function animate() {}\n`)
  assert.deepEqual(ids(reach), ['vue/dialog'])
  assert.deepEqual(ids(change('packages/ui-dom/src/popups/unused.ts', '')), [])
})

test('an `export * from` line added to a barrel changes the names it brings', () => {
  const reach = change('packages/ui-core/src/index.ts', `export * from './state'\n`)
  assert.deepEqual(reach.exports, ['store'])
  // internals re-exports `store` by name; tabs imports it from core.
  assert.deepEqual(ids(reach), ['svelte/tabs'])
})

test('a new file changes every export it has', () => {
  assert.deepEqual(change('packages/ui-core/src/state.ts', undefined).exports, [
    'Host',
    'createState',
    'createOther',
  ])
})

test('a .svelte template change reaches its component and `import()` importers', () => {
  const reach = change(
    'packages/ui-svelte/src/switch/SwitchRoot.svelte',
    `<script lang="ts">\n  import { createOther } from '@hamur/ui-core'\n  const value = createOther()\n</script>\n<b>{value}</b>\n`,
  )
  assert.deepEqual(ids(reach), ['svelte/switch', 'svelte/tabs'])
})

test('a change to a component file reaches the components whose folder imports it', () => {
  const reach = change(
    'packages/ui-vue/src/combobox/root.ts',
    `import { useState } from '../internals'\nexport const ComboboxRoot = () => useState() + 1\n`,
  )
  assert.deepEqual(ids(reach), ['vue/autocomplete', 'vue/combobox'])
})

test(
  "the repository's graph resolves every relative import inside its packages",
  { timeout: 30_000 },
  () => {
    const started = performance.now()
    const unresolved = graph().check()
    const seconds = (performance.now() - started) / 1000
    assert.deepEqual(
      unresolved.filter((line) => !/: (\.\.\/)+(tests\/ui|apps\/ui-showcase)\//.test(line)),
      [],
    )
    // Every file parsed: the worst case of one change.
    assert.ok(seconds < 10, `parsing the whole graph took ${seconds} s`)
  },
)
