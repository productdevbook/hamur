import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test } from 'node:test'
import { createGraph } from './affected'
import { primitiveComponents } from './lib/primitive-components'
import { createEntryResolver } from '../../packages/ui-react/vitest.entry.mts'

const root = mkdtempSync(join(tmpdir(), 'primitive-entry-'))
after(() => rmSync(root, { recursive: true, force: true }))
const upstream = join(root, 'react/src')
const source = join(root, 'react-next/src')
const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, text)
}

write(
  join(source, 'widget/index.ts'),
  `export * as Widget from './index.parts'\nexport type * from './root/WidgetRoot'\n`,
)
write(
  join(source, 'widget/index.parts.ts'),
  `export { WidgetRoot as Root } from './root/WidgetRoot'\n`,
)
write(
  join(source, 'widget/root/WidgetRoot.ts'),
  `export interface WidgetRootState { on: boolean }\nexport function WidgetRoot() {}\n`,
)
write(join(source, 'widget/root/WidgetContext.ts'), `export const WidgetContext = 1\n`)
write(
  join(upstream, 'widget/root/WidgetRoot.test.tsx'),
  `import { WidgetRoot } from './WidgetRoot'\nimport { WidgetContext } from './WidgetContext'\nimport { x } from '../../internals/x'\n`,
)
write(
  join(upstream, 'widget/root/Other.test.tsx'),
  `import { WidgetContext } from './WidgetContext'\nimport * as All from './WidgetRoot'\nimport '../index'\n`,
)
write(join(upstream, 'widget/root/helper.ts'), `import { WidgetContext } from './WidgetContext'\n`)
write(
  join(upstream, 'gadget/root/GadgetRoot.test.tsx'),
  `import { GadgetRoot } from './GadgetRoot'\n`,
)

const resolver = (components: string[], allowed = {}) =>
  createEntryResolver({ upstream, source, components: new Set(components), allowed })
const entry = join(source, 'widget/index.ts')
const test1 = join(upstream, 'widget/root/WidgetRoot.test.tsx')

test('a listed component is reached through its public entry when it exports the names', () => {
  const r = resolver(['widget'])
  assert.equal(r.relative('./WidgetRoot', test1), entry)
  assert.equal(r.relative('../index', join(upstream, 'widget/root/Other.test.tsx')), entry)
  assert.equal(r.entryForPath(join(upstream, 'widget')), entry)
})

test('an import of a name the entry lacks fails naming the test file and the import', () => {
  const r = resolver(['widget'])
  assert.throws(
    () => r.relative('./WidgetContext', test1),
    /widget\/root\/WidgetRoot\.test\.tsx imports WidgetContext from '\.\/WidgetContext'.*widget\/index\.ts/,
  )
})

test('a recorded import keeps the component file, only for the test and specifier named', () => {
  const allowed = { 'widget/root/WidgetRoot.test.tsx': ['./WidgetContext'] }
  const r = resolver(['widget'], allowed)
  assert.equal(r.relative('./WidgetContext', test1), undefined)
  assert.throws(() => r.relative('./WidgetContext', join(upstream, 'widget/root/Other.test.tsx')))
})

test('components outside the list, files outside the component and non-test importers are untouched', () => {
  const r = resolver(['widget'])
  assert.equal(
    r.relative('./GadgetRoot', join(upstream, 'gadget/root/GadgetRoot.test.tsx')),
    undefined,
  )
  assert.equal(r.relative('../../internals/x', test1), undefined)
  assert.equal(r.relative('./WidgetContext', join(upstream, 'widget/root/helper.ts')), undefined)
  assert.equal(resolver([]).relative('./WidgetContext', test1), undefined)
  assert.equal(resolver([]).entryForPath(join(upstream, 'widget')), undefined)
})

test('a listed component without a public entry fails by name', () => {
  const r = resolver(['gadget'])
  assert.throws(
    () => r.entryForPath(join(upstream, 'gadget')),
    /"gadget" is listed in PRIMITIVE_COMPONENTS but gadget\/index\.ts does not exist/,
  )
})

const configure = (list: string) =>
  write(
    join(root, 'packages/ui-react/vitest.config.mts'),
    `const PRIMITIVE_COMPONENTS = new Set<string>([${list}])\n`,
  )
const widgetFiles = {
  'index.ts': `export * as Widget from './root'\n`,
  'root.ts': `export const WidgetRoot = 1\n`,
  'orphan.ts': `export const orphan = 1\n`,
}
for (const [name, text] of Object.entries(widgetFiles))
  write(join(root, 'packages/ui-react/src/widget', name), text)

test('the scripts read the set from the config', () => {
  configure('')
  assert.deepEqual([...primitiveComponents(root)], [])
  configure(`'widget', 'gadget'`)
  assert.deepEqual([...primitiveComponents(root)], ['widget', 'gadget'])
  rmSync(join(root, 'packages/ui-react/vitest.config.mts'))
  assert.throws(() => primitiveComponents(root), /ENOENT/)
  write(join(root, 'packages/ui-react/vitest.config.mts'), `export default {}\n`)
  assert.throws(() => primitiveComponents(root), /has no `const PRIMITIVE_COMPONENTS/)
})

const touched = (list: string, file: string) => {
  configure(list)
  const text = widgetFiles[file as keyof typeof widgetFiles]
  return createGraph(root)
    .reach(`packages/ui-react/src/widget/${file}`, `${text}export const removed = 1\n`, [
      'widget',
    ])
    .components.map((hit) => `${hit.pkg}/${hit.id}`)
}

test('a listed component counts in react-next through the files its entry imports only', () => {
  assert.deepEqual(touched('', 'orphan.ts'), ['react-next/widget'])
  assert.deepEqual(touched(`'widget'`, 'orphan.ts'), [])
  assert.deepEqual(touched(`'widget'`, 'root.ts'), ['react-next/widget'])
  assert.deepEqual(touched(`'widget'`, 'index.ts'), ['react-next/widget'])
})
