import { readFileSync, realpathSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import type { AnalyzeTarget } from '../../../packages/hamur/src/build/analyze.ts'

export interface HeldPackage {
  name: string
  bytes: number
  /** From the first file that nothing imports down to the package, as far as static imports show. */
  chain: string[]
}

const LOADERS = {
  ts: 'ts',
  mts: 'ts',
  cts: 'ts',
  tsx: 'tsx',
  js: 'jsx',
  jsx: 'jsx',
  mjs: 'js',
  cjs: 'js',
  vue: 'ts',
  svelte: 'ts',
} as const

function importsOf(file: string): string[] {
  const extension = file.slice(file.lastIndexOf('.') + 1) as keyof typeof LOADERS
  const loader = LOADERS[extension]
  if (!loader) return []
  const source = readFileSync(file, 'utf8')
  const scripts =
    extension === 'vue' || extension === 'svelte'
      ? [...source.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)].map((match) => match[1]!)
      : [source]
  const transpiler = new Bun.Transpiler({ loader, trimUnusedImports: false })
  return scripts.flatMap((code) => transpiler.scanImports(code).map((found) => found.path))
}

function packageName(specifier: string) {
  const [first, second] = specifier.split('/')
  return first!.startsWith('@') ? `${first}/${second}` : first!
}

function packageOfFile(file: string) {
  const at = file.lastIndexOf('/node_modules/')
  return at < 0 ? undefined : packageName(file.slice(at + '/node_modules/'.length))
}

function realFile(path: string) {
  try {
    return realpathSync(path)
  } catch {
    return undefined
  }
}

/**
 * The import graph of the server bundle, keyed by package name or, outside node_modules, by file.
 * `stats.json` lists modules and not their imports, so the sources are read again.
 */
function importers(server: AnalyzeTarget, rootDir: string) {
  const packages = new Set<string>()
  const queue: string[] = []
  const seen = new Set<string>()
  const add = (file: string) => {
    if (seen.has(file)) return
    seen.add(file)
    queue.push(file)
  }
  for (const chunk of server.chunks) {
    for (const { name, modules } of chunk.packages) {
      if (name.startsWith('(') && name !== '(app)') continue
      if (name !== '(app)') packages.add(name)
      for (const module of modules) {
        const file = realFile(resolve(rootDir, module.path))
        if (file) add(file)
      }
    }
  }
  const graph = new Map<string, Set<string>>()
  const keyOf = (file: string) => packageOfFile(file) ?? file
  for (let next = 0; next < queue.length; next++) {
    const file = queue[next]!
    // The server build empties a `*.client.*` module, so what it imports is not in the bundle.
    if (/\.client\.[^./]+$/.test(file)) continue
    const from = keyOf(file)
    for (const specifier of importsOf(file)) {
      let to: string | undefined
      if (!/^[./#]/.test(specifier) && packages.has(packageName(specifier))) to = packageName(specifier)
      else {
        let found: string | undefined
        try {
          found = realFile(Bun.resolveSync(specifier, dirname(file)))
        } catch {}
        if (found) {
          add(found)
          to = keyOf(found)
        }
      }
      if (to === undefined || to === from) continue
      let set = graph.get(to)
      if (!set) graph.set(to, (set = new Set()))
      set.add(from)
    }
  }
  return graph
}

/** The shortest path to `name` from a file that nothing imports, or else from any such node. */
function chainTo(graph: Map<string, Set<string>>, name: string) {
  const next = new Map<string, string | undefined>([[name, undefined]])
  const queue = [name]
  let start: string | undefined
  for (let at = 0; at < queue.length; at++) {
    const node = queue[at]!
    const above = [...(graph.get(node) ?? [])].sort()
    if (!above.length) {
      start ??= node
      if (node.startsWith('/')) {
        start = node
        break
      }
    }
    for (const importer of above) {
      if (next.has(importer)) continue
      next.set(importer, node)
      queue.push(importer)
    }
  }
  const chain: string[] = []
  for (let node: string | undefined = start ?? queue.at(-1); node !== undefined; node = next.get(node)) chain.push(node)
  return chain
}

/**
 * The packages of `names` that the server side of a `stats.json` holds, with their bytes over all
 * chunks. A file of a chain is named from `rootDir` when it is below it, else from `repoDir`.
 */
export function heldPackages(
  server: AnalyzeTarget,
  names: readonly string[],
  rootDir: string,
  repoDir: string,
): HeldPackage[] {
  const bytes = new Map<string, number>()
  for (const chunk of server.chunks)
    for (const found of chunk.packages)
      if (names.includes(found.name)) bytes.set(found.name, (bytes.get(found.name) ?? 0) + found.bytes)
  if (!bytes.size) return []
  const root = realpathSync(rootDir)
  const repo = realpathSync(repoDir)
  const graph = importers(server, root)
  const shown = (node: string) => {
    if (!node.startsWith('/')) return node
    const inside = relative(root, node)
    return inside.startsWith('..') ? relative(repo, node) : inside
  }
  return names
    .filter((name) => bytes.has(name))
    .map((name) => ({ name, bytes: bytes.get(name)!, chain: chainTo(graph, name).map(shown) }))
}

export const kib = (bytes: number) => `${Math.round(bytes / 1024).toLocaleString('en-US')} KiB`
