import assert from 'node:assert/strict'
import { test } from 'node:test'
import { selectExamples } from './showcase-select'

const components = ['Dialog', 'Select', 'NumberField']
const frameworks = ['react', 'vue', 'svelte']
const names = (picked: ReturnType<typeof selectExamples>, framework: string) => [
  ...(picked?.get(framework) ?? []),
]

test('an adapter file selects the components it reaches in its own framework only', () => {
  const picked = selectExamples(
    ['packages/ui-vue/src/select/index.ts'],
    () => ({ components: [{ pkg: 'vue', id: 'select' }] }),
    components,
    frameworks,
  )
  assert.deepEqual(names(picked, 'vue'), ['Select'])
  assert.deepEqual(names(picked, 'react'), [])
})

test('a kernel file selects the components every adapter reaches, by kebab-case id', () => {
  const picked = selectExamples(
    ['packages/ui-dom/src/number-field.ts'],
    () => ({
      components: [
        { pkg: 'react-next', id: 'number-field' },
        { pkg: 'svelte', id: 'number-field' },
        { pkg: 'svelte', id: 'no-example' },
      ],
    }),
    components,
    frameworks,
  )
  assert.deepEqual(names(picked, 'react'), ['NumberField'])
  assert.deepEqual(names(picked, 'svelte'), ['NumberField'])
  assert.deepEqual(names(picked, 'vue'), [])
})

test('an example file selects its component, a variant too', () => {
  const picked = selectExamples(
    ['apps/ui-showcase/src/examples/vue/SelectGroups.vue'],
    () => undefined,
    components,
    frameworks,
  )
  assert.deepEqual(names(picked, 'vue'), ['Select'])
  assert.deepEqual(names(picked, 'react'), [])
})

test('the site, the check and a package file the graph does not read select every example', () => {
  for (const file of [
    'apps/ui-showcase/src/examples.css',
    'scripts/ui/showcase-check.ts',
    'packages/ui-vue/package.json',
    'bun.lock',
  ]) {
    assert.equal(
      selectExamples([file], () => undefined, components, frameworks),
      undefined,
      file,
    )
  }
})

test('a test file, a doc and a file that reaches nothing select nothing', () => {
  const picked = selectExamples(
    ['packages/ui-vue/test/select.test.ts', 'docs/design/README.md', 'packages/ui-vue/src/x/y.ts'],
    () => ({ components: [] }),
    components,
    frameworks,
  )
  assert.deepEqual(
    [...picked!.values()].map((set) => set.size),
    [0, 0, 0],
  )
})
