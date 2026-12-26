import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { children, manifest, policy } from '../../packages/ui-core/src/agent/manifest'

const root = resolve(import.meta.dirname, '../..')
const helpers = new Set([
  'unstable-carousel-controls',
  'use-render',
  'unstable-use-media-query',
  'unstable-ref',
  'unstable-tanstack-table',
  'merge-props',
  'types',
  'utils',
  'filter-dropdown',
])

export function coverage(source: string, actual: Iterable<string>, declared: Iterable<string>) {
  const a = new Set(actual),
    b = new Set(declared)
  return [...a]
    .filter((k) => !b.has(k))
    .map((k) => source + ' missing policy: ' + k)
    .concat([...b].filter((k) => !a.has(k)).map((k) => source + ' stale policy: ' + k))
}

const parser = new Bun.Transpiler({ loader: 'ts' })
const jsx = new Bun.Transpiler({ loader: 'tsx' })
export function primitiveExports(source: string) {
  return parser
    .scan(source)
    .exports.filter((name) => name.endsWith('Primitive') && name !== 'definePrimitive')
    .map((name) => name.slice(0, -9))
}
function hasExport(file: string, expected: string, seen = new Set<string>()): boolean {
  if (seen.has(file) || !existsSync(file)) return false
  seen.add(file)
  const source = readFileSync(file, 'utf8')
  if ((file.endsWith('.tsx') ? jsx : parser).scan(source).exports.includes(expected)) return true
  for (const [, path] of source.matchAll(/export\s+\*\s+from\s+['"](\.[^'"]+)['"]/g)) {
    const base = resolve(dirname(file), path)
    if (
      hasExport(base + '.ts', expected, seen) ||
      hasExport(base + '.tsx', expected, seen) ||
      hasExport(resolve(base, 'index.ts'), expected, seen)
    )
      return true
  }
  return false
}
export function hasReason(reason: string) {
  return !!reason.trim() && !/^none\s+yet\b/i.test(reason.trim())
}
export function checkAgent() {
  const problems: string[] = []
  const components = Object.keys(manifest)
  const docs: { components: { id: string; component: string }[] } = JSON.parse(
    readFileSync(resolve(root, 'scripts/ui/reports/docs/index.json'), 'utf8'),
  )
  const names = new Map(docs.components.map(({ id, component }) => [id, component]))
  names.set('hotkeys', 'registerHotkey')
  names.set('color-mode', 'createColorMode')
  problems.push(
    ...coverage(
      'docs',
      docs.components.map((c: { id: string }) => c.id),
      components,
    ),
  )
  for (const adapter of ['web', 'vue', 'angular', 'svelte', 'solid', 'react']) {
    const dir = resolve(root, 'packages/ui-' + adapter + '/src')
    const ids = readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && d.name !== 'internals' && !helpers.has(d.name))
      .map((d) => d.name)
    problems.push(...coverage(adapter, ids, components))
    for (const id of ids) {
      const file = resolve(dir, id, 'index.ts')
      const rootOnly =
        adapter === 'angular' && ['avatar', 'collapsible', 'meter', 'progress'].includes(id)
      const name = (names.get(id) ?? id) + (rootOnly ? 'Root' : '')
      if (!hasExport(file, name)) problems.push(adapter + ' missing export: ' + id + ' ' + name)
    }
  }
  const exports = new Set<string>()
  for (const pkg of ['core', 'dom']) {
    const dir = resolve(root, 'packages/ui-' + pkg + '/src')
    for (const path of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!path.endsWith('.ts')) continue
      const source = readFileSync(resolve(dir, path), 'utf8')
      for (const name of primitiveExports(source)) exports.add(name)
      for (const [, name] of source.matchAll(/definePrimitive\(\{\s*name:\s*['"]([^'"]+)['"]/g)) {
        if (!policy(name)) problems.push('missing primitive policy: ' + name)
      }
    }
  }
  const expected = [
    ...components.filter((k) => k !== 'hotkeys' && k !== 'color-mode'),
    ...Object.keys(children),
  ]
  problems.push(
    ...coverage(
      'primitive export',
      exports,
      expected.map((id) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())),
    ),
  )
  for (const [id, p] of Object.entries({ ...manifest, ...children })) {
    if (
      'reason' in p && p.reason !== undefined
        ? !hasReason(p.reason)
        : !p.actions.length && !p.press.length
    )
      problems.push('missing reason: ' + id)
  }
  return problems
}
if (import.meta.main) {
  const errors = checkAgent()
  if (errors.length) throw new Error(errors.join('\n'))
}
