import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { generate, stale } from './gen-parts'

const ROOT = resolve(import.meta.dirname, '../..')
const { compile } = (await import(
  import.meta.resolve('svelte/compiler', `file://${ROOT}/packages/ui-svelte/package.json`)
)) as { compile(source: string, options: { generate: string; filename: string }): unknown }
const CONFORMANCE = resolve(ROOT, 'packages/ui-svelte/test/primitive/parts')

const check = () =>
  spawnSync('bun', ['scripts/ui/gen-parts.ts', '--check'], { cwd: ROOT, encoding: 'utf8' })

test('svelte: the root binds each controlled option and passes the others as they are', async () => {
  const { files } = await generate('conformance', 'svelte')
  const root = files['ConformanceRoot.svelte']
  assert.match(
    root,
    /let \{ checked = \$bindable\(\), checked: checkedProp, defaultChecked, onCheckedChange, disabled, orientation, ref = \$bindable\(null\), \.\.\.rest \}/,
  )
  assert.match(
    root,
    /checked: checkedProp, defaultChecked, onCheckedChange: \(next: any, details: any\) => \{ onCheckedChange\?\.\(next, details\); if \(!details\.isCanceled\) checked = next \}/,
  )
  assert.match(root, /usePart\('conformance', 'root', \(\) => \(\{\}\), \(\) => rest, \{ ref: /)
  assert.match(root, /<Part \{part\} tag="span" \/>/)
  assert.doesNotMatch(root, /disabled = \$bindable/)
})

test('svelte: a keyed slot takes its prop and renders as its tag', async () => {
  const { files } = await generate('conformance', 'svelte')
  assert.match(
    files['ConformanceItem.svelte'],
    /let \{ ref = \$bindable\(null\), key, \.\.\.rest \}: PartPropsOf<typeof primitive, 'item'>/,
  )
  assert.match(files['ConformanceItem.svelte'], /\(\) => \(\{ key \}\)/)
  assert.match(files['ConformanceTrigger.svelte'], /tag="button"/)
  assert.match(files['ConformancePopup.svelte'], /tag="div"/)
})

test('svelte: a form control makes parts for its tagged slots only and renders its hidden inputs after the root', async () => {
  const { files } = await generate('switch', 'svelte')
  assert.deepEqual(Object.keys(files).toSorted(), [
    'SwitchRoot.svelte',
    'SwitchThumb.svelte',
    'index.parts.ts',
  ])
  assert.match(
    files['SwitchRoot.svelte'],
    /<Part \{part\} tag="span" \/>\{#if control\.shows\('uncheckedInput'\)\}<HiddenInput name="switch" slot="uncheckedInput" \/>\{\/if\}<HiddenInput name="switch" slot="input" ref=\{control\.inputRef\} \/>/,
  )
})

test('svelte: one file per slot and an index naming the parts', async () => {
  const { files } = await generate('conformance', 'svelte')
  assert.deepEqual(Object.keys(files).sort(), [
    'ConformanceItem.svelte',
    'ConformancePopup.svelte',
    'ConformanceRoot.svelte',
    'ConformanceTrigger.svelte',
    'index.parts.ts',
  ])
  assert.match(
    files['index.parts.ts'],
    /export \{ default as Root \} from '\.\/ConformanceRoot\.svelte'/,
  )
})

test('svelte: every generated template compiles for the client and the server', async () => {
  const { files } = await generate('conformance', 'svelte')
  for (const [name, content] of Object.entries(files)) {
    if (!name.endsWith('.svelte')) continue
    for (const generateFor of ['client', 'server'] as const) {
      assert.doesNotThrow(
        () => compile(content, { generate: generateFor, filename: name }),
        `${name} (${generateFor})`,
      )
    }
  }
})

test('svelte: the generated files in the repository are current, and a changed one is reported', async () => {
  assert.deepEqual(await stale(['conformance', 'floor'], ['svelte']), [])
  const file = resolve(CONFORMANCE, 'ConformanceItem.svelte')
  const original = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, original.replace('tag="span"', 'tag="div"'))
    assert.deepEqual(await stale(['conformance'], ['svelte']), [
      'packages/ui-svelte/test/primitive/parts/ConformanceItem.svelte',
    ])
  } finally {
    writeFileSync(file, original)
  }
})

test(
  '--check exits 1 for a generated file that differs, and 0 when they are current',
  { timeout: 60_000 },
  async () => {
    assert.equal(check().status, 0)
    const file = resolve(CONFORMANCE, 'ConformancePopup.svelte')
    const original = readFileSync(file, 'utf8')
    try {
      writeFileSync(file, `${original}<!-- edited -->\n`)
      const result = check()
      assert.equal(result.status, 1)
      assert.match(result.stderr, /ConformancePopup\.svelte/)
    } finally {
      writeFileSync(file, original)
    }
  },
)

const angular = (await generate('conformance', 'angular')).files['index.ts']

test('angular: one standalone directive per slot, selected by [base<Component><Part>]', () => {
  for (const part of ['Root', 'Item', 'Trigger', 'Popup']) {
    assert.match(angular, new RegExp(`selector: '\\[hamurConformance${part}\\]'`))
    assert.match(angular, new RegExp(`export class Conformance${part} \\{`))
  }
  assert.equal(angular.match(/@Directive\(/g)?.length, 4)
})

test('angular: each input is typed from its descriptor and has its default', () => {
  assert.match(
    angular,
    /readonly disabled = input<boolean, unknown>\(false, \{ transform: booleanAttribute \}\)/,
  )
  assert.match(angular, /readonly orientation = input<'horizontal' \| 'vertical'>\('horizontal'\)/)
  assert.match(angular, /readonly checked = input<boolean \| undefined>\(undefined\)/)
  assert.match(
    angular,
    /readonly defaultChecked = input<boolean \| undefined, unknown>\(undefined, \{\s+transform: booleanAttribute/,
  )
  assert.match(angular, /readonly key = input\.required<number>\(\)/)
  assert.doesNotMatch(angular, /input<unknown>/)
})

test('angular: one output per change callback, emitting { <key>, details }', () => {
  assert.match(
    angular,
    /readonly checkedChange = output<\{\s+checked: NonNullable<Options\['checked'\]>/,
  )
  assert.equal(angular.match(/= output</g)?.length, 1)
})

test('angular: the output of a nullable option keeps its `null`', async () => {
  const { files } = await generate('list-detail', 'angular')
  assert.match(
    files['index.ts'],
    /readonly valueChange = output<\{\s*value: Exclude<Options\['value'\], undefined>/,
  )
})

test("angular: host metadata names the slot's attributes, and binds no event (BN-582)", () => {
  assert.match(angular, /'\[attr\.aria-checked\]': "part\.attr\('aria-checked'\)"/)
  assert.match(angular, /'\[attr\.data-orientation\]'/)
  assert.doesNotMatch(angular, /'\((keydown|click|mousedown)\)'/)
})

test('angular: only the slots a reference names take an id, and every body is one injectPart', () => {
  assert.match(angular, /export class ConformanceItem \{[^}]*readonly id = input</)
  assert.match(angular, /export class ConformancePopup \{[^}]*readonly id = input</)
  assert.doesNotMatch(angular, /export class ConformanceRoot \{[^}]*readonly id = /)
  assert.doesNotMatch(angular, /export class ConformanceTrigger \{[^}]*readonly id = /)
  assert.equal(angular.match(/injectPart\(PRIMITIVE/g)?.length, 4)
  assert.match(angular, /providers: \[providePrimitive\(PRIMITIVE\)\]/)
})

test('angular: the generated files are current, and a changed one is reported', async () => {
  assert.deepEqual(await stale(['conformance', 'floor'], ['angular']), [])
  const file = resolve(ROOT, 'packages/ui-angular/test/primitive/parts/index.ts')
  const original = readFileSync(file, 'utf8')
  try {
    writeFileSync(
      file,
      original.replace('input<boolean, unknown>(false', 'input<boolean, unknown>(true'),
    )
    assert.deepEqual(await stale(['conformance'], ['angular']), [
      'packages/ui-angular/test/primitive/parts/index.ts',
    ])
  } finally {
    writeFileSync(file, original)
  }
})

test(
  'a scoped Web check checks its own files and the complete package manifest',
  { timeout: 60_000 },
  () => {
    const part = 'packages/ui-web/src/switch/generated/custom-elements.json'
    const manifest = 'packages/ui-web/custom-elements.json'
    const original = readFileSync(resolve(ROOT, part), 'utf8')
    const combined = readFileSync(resolve(ROOT, manifest), 'utf8')
    const run = () =>
      spawnSync('bun', ['scripts/ui/gen-parts.ts', 'switch', '--framework', 'web', '--check'], {
        cwd: ROOT,
        encoding: 'utf8',
      })
    try {
      writeFileSync(resolve(ROOT, part), '{}\n')
      const edited = run()
      assert.equal(edited.status, 1)
      assert.ok(edited.stderr.includes(part))
      assert.ok(!edited.stderr.includes(manifest))

      writeFileSync(resolve(ROOT, part), original)
      writeFileSync(resolve(ROOT, manifest), original)
      const partial = run()
      assert.equal(partial.status, 1)
      assert.ok(partial.stderr.includes(manifest))
      assert.ok(!partial.stderr.includes(part))
    } finally {
      writeFileSync(resolve(ROOT, part), original)
      writeFileSync(resolve(ROOT, manifest), combined)
    }
  },
)
