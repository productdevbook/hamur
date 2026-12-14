import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { exampleFiles, stylesOf } from '../../apps/ui/app/lib/docs-vite'

const APP = new URL('../../apps/ui-examples/app/', import.meta.url).pathname
const LIBRARIES = [
  ['react', 'tsx'],
  ['vue', 'vue'],
  ['svelte', 'svelte'],
  ['solid', 'tsx'],
  ['angular', 'ts'],
  ['html', 'html'],
] as const

/** The top-level rules of a stylesheet, each as its text (an at-rule with its body is one). */
function blocks(css: string): string[] {
  const out: string[] = []
  let depth = 0
  let start = 0
  for (let i = 0; i < css.length; i++) {
    const c = css[i]
    if (c === '/' && css[i + 1] === '*') {
      i = css.indexOf('*/', i) + 1
    } else if (c === '"' || c === "'") {
      for (i++; css[i] !== c; i++) if (css[i] === '\\') i++
    } else if (c === '{') {
      depth++
    } else if (c === '}' && --depth === 0) {
      out.push(
        css
          .slice(start, i + 1)
          .replace(/^(\s*\/\*[\s\S]*?\*\/)+/, '')
          .trim(),
      )
      start = i + 1
    }
  }
  return out
}
const classesOf = (rule: string) =>
  [
    ...rule
      .slice(0, rule.indexOf('{') < 0 ? undefined : rule.indexOf('{'))
      .matchAll(/\.(-?[A-Za-z_][\w-]*)/g),
  ].map((m) => m[1])
/** The words an example writes, but not its tag names or the paths it imports: only a class can name a rule. */
const words = (text: string) =>
  new Set(
    text
      .replace(/<\/?[A-Za-z][\w-]*/g, '<')
      .replace(/(['"`])[^'"`\n]*\/[^'"`\n]*\1/g, '')
      .match(/[A-Za-z_][\w-]*/g),
  )

const styles = (name: string) => readFileSync(`${APP}styles/${name}.css`, 'utf8')

test('examples.css imports every stylesheet of styles/, base first', () => {
  const listed = [
    ...readFileSync(`${APP}examples.css`, 'utf8').matchAll(/@import '\.\/styles\/([^']+)\.css';/g),
  ].map((m) => m[1])
  const files = readdirSync(`${APP}styles`).map((name) => name.slice(0, -4))
  assert.equal(listed[0], 'base')
  assert.deepEqual([...listed].sort(), files.sort())
})

test("a docs page's examples find every rule for their classes in base.css or the page's own stylesheet", () => {
  const every = new Map<string, Set<string>>()
  for (const name of readdirSync(`${APP}styles`)) {
    for (const rule of blocks(styles(name.slice(0, -4)))) {
      for (const c of classesOf(rule)) (every.get(c) ?? every.set(c, new Set()).get(c)!).add(rule)
    }
  }
  const missing: string[] = []
  for (const [page, files] of exampleFiles()) {
    if (files.size === 0) continue
    const used = new Set<string>()
    for (const [library, ext] of LIBRARIES) {
      for (const file of files) {
        const path = `${APP}islands/${library}/${file}.${ext}`
        if (!existsSync(path)) continue
        for (const word of words(readFileSync(path, 'utf8'))) used.add(word)
      }
    }
    const own = stylesOf(page)
    const reach = new Set([
      ...blocks(styles('base')),
      ...(own ? blocks(readFileSync(own, 'utf8')) : []),
    ])
    for (const [c, rules] of every) {
      if (!used.has(c)) continue
      for (const rule of rules)
        if (!reach.has(rule))
          missing.push(`${page}: .${c} in ${rule.slice(0, 60).replace(/\s+/g, ' ')}`)
    }
  }
  assert.deepEqual(missing.slice(0, 20), [])
})
