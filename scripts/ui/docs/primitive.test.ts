import { packageDir } from '../lib/layout'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { primitiveComponents } from '../lib/primitive-components'
import { loadPrimitives, readPrimitive } from './primitive'

const ROOT = resolve(import.meta.dirname, '../../..')

const filesNamed = (dir: string, name: string): string[] =>
  readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry)
    return statSync(path).isDirectory() ? filesNamed(path, name) : entry === name ? [path] : []
  })

// The doc comment and the attribute name of each export of a react-next attribute file.
function pairs(text: string) {
  const out = new Map<string, string>()
  for (const m of text.matchAll(
    /\/\*\*((?:(?!\*\/)[\s\S])*)\*\/\s*export const \w+ = '([^']+)'/g,
  )) {
    const description = m[1]
      .split('\n')
      .map((line) => line.replace(/^\s*\*? ?/, '').trimEnd())
      .filter((line) => !line.startsWith('@'))
      .join('\n')
      .trim()
    out.set(m[2], description)
  }
  return out
}

const found = loadPrimitives([...primitiveComponents()])

const camel = (id: string) => id.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())

// A component of PRIMITIVE_COMPONENTS reads from its primitive only once docs are written beside it.
const withDocs = (() => {
  const exported = new Set<string>()
  for (const pkg of ['core', 'dom'])
    for (const file of readdirSync(resolve(ROOT, `packages/${packageDir(pkg)}/src`), { recursive: true })) {
      if (typeof file !== 'string' || !file.endsWith('.ts')) continue
      const text = readFileSync(resolve(ROOT, `packages/${packageDir(pkg)}/src`, file), 'utf8')
      for (const m of text.matchAll(/^export const (\w+)Docs\b/gm)) exported.add(m[1])
    }
  return [...primitiveComponents()].filter((id) => exported.has(camel(id)))
})()

test('every component of PRIMITIVE_COMPONENTS with docs beside its primitive is loaded', () => {
  assert.notEqual(withDocs.length, 0)
  assert.deepEqual(
    withDocs.filter((id) => !found.has(id)),
    [],
  )
})

test('the docs of a primitive have no problem against its slots', () => {
  for (const [id, { primitive, docs }] of found)
    assert.deepEqual(readPrimitive(primitive, docs).problems, [], id)
})

test("react-next's data attribute and CSS variable files say what the descriptors' docs say", () => {
  const mismatched: string[] = []
  for (const [id, { docs }] of found) {
    const dir = resolve(ROOT, `packages/ui-react/src/${id}`)
    if (!existsSync(dir)) continue
    for (const part of Object.values(docs.parts)) {
      for (const [suffix, texts] of [
        ['DataAttributes', part.attributes],
        ['CssVars', part.cssVariables],
      ] as const) {
        const [file] = filesNamed(dir, `${part.export}${suffix}.ts`)
        if (!file) continue
        const written = pairs(readFileSync(file, 'utf8'))
        // A file that re-exports another part's holds no pairs of its own.
        if (written.size === 0) continue
        for (const [name, text] of Object.entries(texts ?? {})) {
          const description = typeof text === 'string' ? text : text.description
          // A name the file takes from another (the transition status ones) has no pair here.
          if (written.has(name) && written.get(name) !== description)
            mismatched.push(`${id}: ${part.export}${suffix} ${name}`)
        }
      }
    }
  }
  assert.deepEqual(mismatched, [])
})
