/**
 * Writes what `@hamur/ui-nuxt` registers, from the entry points of `@hamur/ui-vue`:
 *
 *   bun scripts/ui/nuxt-exports.ts [--check]
 *
 * - `packages/ui-nuxt/src/components/<entry>.ts`, one module per entry point that has a component or
 *   a composable: it re-exports the entry's components under flat names (a part that only its
 *   namespace holds, `Switch.Root`, as `SwitchRoot`) and its composables (`use*`), so Nuxt imports
 *   each one by name and the app's bundler drops the entries it does not use.
 * - `packages/ui-nuxt/src/exports.ts`, the names of each of those modules, which the module hands
 *   to `addComponent` and `addImports`.
 *
 * Every entry point is imported, and a component is what it exports as a Vue component, so a new
 * component of ui-vue appears here when this runs again. Two entries that export one name: the
 * entry whose name starts the export's name (`dialog` for `useDialogRootContext`) keeps it.
 * `--check` exits 1 when a file differs from what the entry points give; the package's build runs it.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { format } from 'oxfmt'

const ROOT = resolve(import.meta.dirname, '../..')
const VUE = resolve(ROOT, 'packages/ui-vue')
const OUT = resolve(ROOT, 'packages/ui-nuxt/src')
const OXFMT = JSON.parse(readFileSync(resolve(ROOT, 'scripts/ui/oxfmt.config.json'), 'utf8'))
const check = process.argv.includes('--check')

const pascal = (entry: string) =>
  entry
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join('')

const isComponent = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  (typeof (value as { setup?: unknown }).setup === 'function' ||
    typeof (value as { render?: unknown }).render === 'function')

const isNamespace = (value: unknown) =>
  typeof value === 'object' &&
  value !== null &&
  !isComponent(value) &&
  Object.getPrototypeOf(value) === Object.prototype

const isComposable = (name: string, value: unknown) =>
  typeof value === 'function' && /^use[A-Z]/.test(name)

/** `./src/*\/index.ts`: every folder of ui-vue with that file is an entry point. */
const pattern = JSON.parse(readFileSync(resolve(VUE, 'package.json'), 'utf8')).exports['./*']
if (typeof pattern !== 'string' || !pattern.includes('*'))
  throw new Error(`@hamur/ui-vue: exports['./*'] is ${JSON.stringify(pattern)}, not a pattern`)
const [head, tail] = pattern.split('*')
const entries = readdirSync(resolve(VUE, head))
  .filter((name) => existsSync(resolve(VUE, `${head}${name}${tail}`)))
  .sort()

interface Found {
  entry: string
  value: unknown
  /** Where the entry holds it: its own export, or `[namespace, member]`. */
  from: string | [string, string]
}

const components = new Map<string, Found[]>()
const composables = new Map<string, Found[]>()
const add = (into: Map<string, Found[]>, name: string, found: Found) => {
  const list = into.get(name) ?? []
  if (!list.some((other) => other.entry === found.entry && other.value === found.value))
    list.push(found)
  into.set(name, list)
}

for (const entry of entries) {
  const mod = (await import(resolve(VUE, `${head}${entry}${tail}`))) as Record<string, unknown>
  for (const [name, value] of Object.entries(mod)) {
    if (/^[A-Z]/.test(name) && isComponent(value))
      add(components, name, { entry, value, from: name })
    if (isComposable(name, value)) add(composables, name, { entry, value, from: name })
  }
  for (const [namespace, value] of Object.entries(mod)) {
    if (!/^[A-Z]/.test(namespace) || !isNamespace(value)) continue
    for (const [member, part] of Object.entries(value as Record<string, unknown>)) {
      if (!/^[A-Z]/.test(member) || !isComponent(part)) continue
      const name = `${namespace}${member}`
      if (mod[name] === part) continue
      add(components, name, { entry, value: part, from: [namespace, member] })
    }
  }
}

const problems: string[] = []

/** The one entry that keeps `name`: the only one, or the one whose name starts it. */
function owner(name: string, list: Found[], stem: string): Found | undefined {
  if (list.length === 1) return list[0]
  const owners = list.filter((found) => stem.startsWith(pascal(found.entry)))
  const longest = Math.max(...owners.map((found) => found.entry.length))
  const kept = owners.filter((found) => found.entry.length === longest)
  if (kept.length === 1) return kept[0]
  const values = new Set(list.map((found) => found.value))
  if (values.size === 1) return list[0]
  problems.push(
    `${name}: exported by ${list.map((found) => found.entry).join(', ')} as different values, and no one entry's name starts it`,
  )
  return undefined
}

const byEntry = new Map<string, { components: Found[]; names: string[]; composables: string[] }>()
const slot = (entry: string) => {
  const found = byEntry.get(entry) ?? { components: [], names: [], composables: [] }
  byEntry.set(entry, found)
  return found
}
for (const [name, list] of [...components].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const kept = owner(name, list, name)
  if (!kept) continue
  slot(kept.entry).components.push(kept)
  slot(kept.entry).names.push(name)
}
for (const [name, list] of [...composables].sort(([a], [b]) => (a < b ? -1 : 1))) {
  const kept = owner(name, list, name.slice(3))
  if (kept) slot(kept.entry).composables.push(name)
}
if (problems.length > 0) {
  console.error(`nuxt-exports: ${problems.join('\n')}`)
  process.exit(1)
}

const files = new Map<string, string>()
const sorted = [...byEntry].sort(([a], [b]) => (a < b ? -1 : 1))
for (const [entry, found] of sorted) {
  const source = `@hamur/ui-vue/${entry}`
  const direct = [
    ...found.components.filter((f) => typeof f.from === 'string').map((f) => f.from as string),
    ...found.composables,
  ].sort()
  const members = found.components.filter((f) => typeof f.from !== 'string')
  const namespaces = [...new Set(members.map((f) => (f.from as [string, string])[0]))].sort()
  const lines = [`// Generated by scripts/ui/nuxt-exports.ts from ${source}.`]
  if (namespaces.length) lines.push(`import { ${namespaces.join(', ')} } from '${source}'`, '')
  if (direct.length) lines.push(`export { ${direct.join(', ')} } from '${source}'`, '')
  for (const f of members) {
    const [namespace, member] = f.from as [string, string]
    lines.push(
      `export const ${namespace}${member}: typeof ${namespace}.${member} = ${namespace}.${member}`,
    )
  }
  files.set(`components/${entry}.ts`, `${lines.join('\n').trimEnd()}\n`)
}

const record = (pick: (found: { names: string[]; composables: string[] }) => string[]) =>
  sorted
    .filter(([, found]) => pick(found).length > 0)
    .map(
      ([entry, found]) =>
        `  '${entry}': [${pick(found)
          .map((n) => `'${n}'`)
          .join(', ')}],`,
    )
    .join('\n')
files.set(
  'exports.ts',
  [
    '// Generated by scripts/ui/nuxt-exports.ts from the entry points of @hamur/ui-vue.',
    '',
    '/** The components of each module of `./components/`, by the ui-vue entry point it re-exports. */',
    `export const components: Record<string, string[]> = {\n${record((f) => f.names)}\n}`,
    '',
    '/** The composables of each module of `./components/`. */',
    `export const composables: Record<string, string[]> = {\n${record((f) => f.composables)}\n}`,
    '',
  ].join('\n'),
)

const stale: string[] = []
const wanted = new Set(files.keys())
for (const [path, text] of files) {
  const code = (await format(path, text, OXFMT)).code
  const file = resolve(OUT, path)
  const current = existsSync(file) ? readFileSync(file, 'utf8') : undefined
  if (current === code) continue
  stale.push(path)
  if (!check) {
    mkdirSync(resolve(file, '..'), { recursive: true })
    writeFileSync(file, code)
  }
}
const componentsDir = resolve(OUT, 'components')
for (const name of existsSync(componentsDir) ? readdirSync(componentsDir) : []) {
  if (wanted.has(`components/${name}`)) continue
  stale.push(`components/${name}`)
  if (!check) rmSync(resolve(componentsDir, name))
}

const count = [...byEntry.values()].reduce((sum, found) => sum + found.names.length, 0)
const hooks = [...byEntry.values()].reduce((sum, found) => sum + found.composables.length, 0)
if (check && stale.length > 0) {
  console.error(
    `nuxt-exports --check: stale ${stale.join(', ')}; run bun scripts/ui/nuxt-exports.ts`,
  )
  process.exit(1)
}
console.log(
  `nuxt-exports: ${count} components and ${hooks} composables from ${byEntry.size} of ${entries.length} entry points${check ? ', up to date' : stale.length ? `, wrote ${stale.join(', ')}` : ', up to date'}`,
)
