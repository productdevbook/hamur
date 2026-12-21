import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import ts from 'typescript'
import { afterAll, describe, expect, it } from 'vitest'
import { frameworks, registry } from '../registry.ts'

const ROOT = join(import.meta.dirname, '..')
const RENDER = join(import.meta.dirname, 'server-html/render.ts')
const FIXTURES = join(import.meta.dirname, 'fixtures/server-html')
const out = mkdtempSync(join(tmpdir(), 'browser-only-'))

afterAll(() => rmSync(out, { recursive: true, force: true }))

/** The scripts of a file, every other line left empty so that line numbers hold. */
function scripts(path: string) {
  const source = readFileSync(path, 'utf8')
  if (!/\.(vue|svelte)$/.test(path)) return source
  const inside = new Set<number>()
  for (const match of source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    const from = source.slice(0, match.index).split('\n').length
    const to = from + match[0].split('\n').length - 1
    for (let line = from + 1; line < to; line += 1) inside.add(line)
  }
  return source
    .split('\n')
    .map((text, index) => (inside.has(index + 1) ? text : ''))
    .join('\n')
}

/** The value imports, `export … from` and `import()` of a file: the specifier and its line. */
function loads(path: string) {
  const kind = path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const file = ts.createSourceFile(path, scripts(path), ts.ScriptTarget.Latest, true, kind)
  const found: { specifier: string; line: number }[] = []
  const add = (node: ts.Node) => {
    if (!ts.isStringLiteralLike(node)) return
    const { line } = file.getLineAndCharacterOfPosition(node.getStart(file))
    found.push({ specifier: node.text, line: line + 1 })
  }
  const typesOnly = (elements: ts.NodeArray<ts.ImportSpecifier | ts.ExportSpecifier>) =>
    elements.length > 0 && elements.every((element) => element.isTypeOnly)
  const visit = (node: ts.Node) => {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause
      const named = clause?.namedBindings
      const type =
        clause?.phaseModifier === ts.SyntaxKind.TypeKeyword ||
        (!clause?.name && !!named && ts.isNamedImports(named) && typesOnly(named.elements))
      if (!type) add(node.moduleSpecifier)
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier) {
      const named = node.exportClause
      const type = node.isTypeOnly || (!!named && ts.isNamedExports(named) && typesOnly(named.elements))
      if (!type) add(node.moduleSpecifier)
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      add(node.arguments[0])
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

function sources(dir: string) {
  return readdirSync(dir, { recursive: true, encoding: 'utf8' })
    .filter((path) => /\.(tsx?|vue|svelte)$/.test(path))
    .map((path) => join(dir, path))
}

/** Every load of a browser-only package outside a `*.client.ts` module. */
function findLoads(root: string) {
  const found: string[] = []
  for (const entry of registry) {
    // `styles/` is written into the files of every library.
    for (const folder of entry.browserOnly ? [...frameworks, 'styles' as const] : []) {
      const framework = folder === 'styles' ? 'react' : folder
      const module = entry.files[framework]?.find((file) => file.path.endsWith('.client.ts'))
      for (const path of sources(join(root, folder))) {
        if (path.endsWith('.client.ts')) continue
        for (const { specifier, line } of loads(path)) {
          const name = entry.browserOnly!.find(
            (browser) => specifier === browser || specifier.startsWith(`${browser}/`),
          )
          if (!name) continue
          found.push(
            `packages/ui/${relative(root, path)}:${line} imports ${name}, a browser-only package of ` +
              `the ${entry.name} item; import it in ${module!.path.split('/').at(-1)} with import()`,
          )
        }
      }
    }
  }
  return found
}

describe('browser-only packages', () => {
  it('are loaded only by a *.client.ts module', () => {
    expect(findLoads(ROOT)).toEqual([])
  })

  it.each(frameworks)('the %s chart renders on the server to its recorded HTML', (framework) => {
    const html = join(out, `${framework}.html`)
    const run = spawnSync('bun', [RENDER, framework, html], { encoding: 'utf8' })
    if (run.status !== 0) throw new Error(run.stderr || run.stdout || String(run.error))
    const rendered = readFileSync(html, 'utf8')
    const fixture = join(FIXTURES, `${framework}-chart.html`)
    if (!existsSync(fixture)) {
      throw new Error(`${fixture} is not recorded; the server HTML is:\n${rendered}`)
    }
    expect(rendered).toBe(readFileSync(fixture, 'utf8'))
    expect(rendered).not.toContain('data-state=')
  }, 60_000)
})
