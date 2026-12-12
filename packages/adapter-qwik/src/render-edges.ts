import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { mask } from "hamur/kit"
import type { Segment } from "./build-state.ts"

/** The `$` functions whose segments run while Qwik renders a component in the browser, before the paint. */
export const RENDER_CONTEXTS: ReadonlySet<string> = new Set([
  "component$",
  "useTask$",
  "useComputed$",
  "createComputed$",
  "useResource$",
  "useSerializer$",
  "useStyles$",
  "useStylesScoped$",
])

const IMPORT = /(?<![\w$.])import(?:\s+([^"'();]*?)\s*from)?\s*(["'])([^"'\n]*)\2/g
const REEXPORT = /(?<![\w$.])export\s*(\*(?:\s*as\s+([\w$]+))?|\{([^{}]*)\})\s*from\s*(["'])([^"'\n]*)\4/g
const LOCAL = /(?<![\w$.])export\s+(?:async\s+)?(?:function\s*\*?|class|const|let|var)\s+([\w$]+)/g
const LIST = /(?<![\w$.])export\s*\{([^{}]*)\}(?!\s*from)/g
const DEFAULT = /(?<![\w$.])export\s+default(?![\w$])/
const DEFAULT_COMPONENT = /(?<![\w$.])export\s+default\s+componentQrl\(\s*q_(s_\w+)\s*\)/
const QRL = /(?<![\w$.])qrl\(\s*\(\)\s*=>\s*import\(\s*(["'])[^"'\n]*\1\s*\)\s*,\s*(["'])(s_\w+)\2/g
const SOURCE = /\.(?:[cm]?[jt]sx?|mdx)$/
const JSX = /\.(?:[jt]sx|mdx)$/

interface ModuleInfo {
  /** Whether its code was read; an unread module counts every import as used and every export as its own. */
  read: boolean
  /** Each static import: the resolved path and the names it binds, `*` for the namespace or a bare import. */
  imports: Array<{ path: string; names: string[] }>
  /** `export * from`, by resolved path. */
  stars: string[]
  /** `export { a as b } from` and `export * as b from`, by exported name. */
  named: Map<string, { path: string; imported: string }>
  /** The names it exports from its own code, `default` included. */
  locals: Set<string>
}

/** The names a clause between `import` and `from` binds: `default`, `*` for a namespace, or the imported names. */
function clauseNames(clause: string): string[] {
  const text = clause.trim()
  if (/^type(?=[\s{*])/.test(text) && !/^type\s+from$/.test(text)) return []
  const names: string[] = []
  const braces = /\{([^{}]*)\}/.exec(text)
  if (braces)
    for (const item of braces[1]!.split(",")) {
      const name = item
        .trim()
        .split(/\s+as\s+/)[0]!
        .trim()
      if (name && !name.startsWith("type ")) names.push(name)
    }
  const rest = (braces ? text.slice(0, braces.index) + text.slice(braces.index + braces[0].length) : text)
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
  for (const part of rest) names.push(part.startsWith("*") ? "*" : "default")
  return names
}

/** Each `exported` of `local as exported` in an export list, by the local name. */
const listed = (list: string): Array<[local: string, exported: string]> =>
  list.split(",").flatMap((item) => {
    const [local, exported] = item.trim().split(/\s+as\s+/)
    const name = local?.trim()
    return name && !name.startsWith("type ") ? [[name, (exported ?? name).trim()] as [string, string]] : []
  })

/**
 * `Adapter.renderImports` from the optimizer's output: each render segment is under the module whose render uses it, not under the
 * file whose `qrl(() => import(…))` holds it, so a barrel's `export *` brings only the components a module imports by name.
 *
 * - A file's own `export default` component (a page, a layout, the root) stays under the file.
 * - A segment cut from another (a task of a component) stays under that segment, and so does a component whose `qrl` the
 *   optimizer moved into the one segment that renders it.
 * - Each other render segment is under each module that imports its component's binding, followed through `export *` and
 *   `export { … } from`; an export that is not one `componentQrl(q_…)` brings every component of its file and what the file
 *   imports.
 *
 * `segments` and `files` are the optimizer's modules by absolute path; any other module is read from disk.
 */
export function renderEdges(
  segments: ReadonlyMap<string, Segment>,
  files: ReadonlyMap<string, string>,
  metafile: Bun.BuildMetafile,
  cwd: string,
  read: (path: string) => string | undefined = readSource,
): Record<string, string[]> {
  const keyOf = new Map(Object.keys(metafile.inputs).map((key) => [resolve(cwd, key), key]))
  const pathOf = new Map([...segments].map(([path, segment]) => [segment.symbol, path]))
  const renders = (segment: Segment) => segment.ctxKind === "function" && RENDER_CONTEXTS.has(segment.ctxName)
  const components = new Map<string, string[]>()
  for (const [path, segment] of segments)
    if (segment.parent === null && renders(segment) && keyOf.has(path))
      components.set(segment.file, [...(components.get(segment.file) ?? []), segment.symbol])

  const importers = new Map<string, Set<string>>()
  for (const [key, input] of Object.entries(metafile.inputs))
    for (const edge of input.imports)
      if (edge.kind === "import-statement" && !edge.external) {
        const to = resolve(cwd, edge.path)
        if (!importers.has(to)) importers.set(to, new Set())
        importers.get(to)!.add(resolve(cwd, key))
      }
  const reaching = new Set<string>()
  const stack = [...components.keys()]
  while (stack.length) {
    const path = stack.pop()!
    if (reaching.has(path)) continue
    reaching.add(path)
    stack.push(...(importers.get(path) ?? []))
  }

  const infos = new Map<string, ModuleInfo>()
  const infoOf = (path: string): ModuleInfo => {
    const known = infos.get(path)
    if (known) return known
    const key = keyOf.get(path)
    const edges = (key === undefined ? [] : metafile.inputs[key]!.imports).filter(
      (edge) => edge.kind === "import-statement" && !edge.external,
    )
    const specified = new Map(edges.map((edge) => [edge.original ?? edge.path, resolve(cwd, edge.path)]))
    const code = segments.get(path)?.code ?? files.get(path) ?? read(path)
    const info: ModuleInfo = { read: code !== undefined, imports: [], stars: [], named: new Map(), locals: new Set() }
    infos.set(path, info)
    if (code === undefined) {
      for (const edge of edges) info.imports.push({ path: resolve(cwd, edge.path), names: ["*"] })
      info.stars.push(...edges.map((edge) => resolve(cwd, edge.path)))
      return info
    }
    const masked = mask(code, { jsx: !segments.has(path) && !files.has(path) && JSX.test(path), keepStrings: true })
    for (const found of masked.matchAll(IMPORT)) {
      const to = specified.get(found[3]!)
      if (to === undefined) continue
      const names = found[1] === undefined ? ["*"] : clauseNames(found[1])
      if (names.length) info.imports.push({ path: to, names })
    }
    for (const found of masked.matchAll(REEXPORT)) {
      const to = specified.get(found[5]!)
      if (to === undefined) continue
      if (found[3] !== undefined)
        for (const [imported, exported] of listed(found[3])) info.named.set(exported, { path: to, imported })
      else if (found[2] !== undefined) info.named.set(found[2], { path: to, imported: "*" })
      else info.stars.push(to)
    }
    for (const found of masked.matchAll(LOCAL)) info.locals.add(found[1]!)
    for (const found of masked.matchAll(LIST)) for (const [, exported] of listed(found[1]!)) info.locals.add(exported)
    if (DEFAULT.test(masked)) info.locals.add("default")
    return info
  }

  const definer = (path: string, name: string, seen: Set<string>): { path: string; name: string } | undefined => {
    if (seen.has(path)) return undefined
    seen.add(path)
    if (!reaching.has(path)) return { path, name }
    const info = infoOf(path)
    if (!info.read || info.locals.has(name)) return { path, name }
    const named = info.named.get(name)
    if (named)
      return named.imported === "*" ? { path: named.path, name: "*" } : definer(named.path, named.imported, seen)
    for (const star of info.stars) {
      const found = definer(star, name, seen)
      if (found) return found
    }
    return undefined
  }

  const componentOf = (path: string, name: string): string | undefined => {
    const code = files.get(path)
    if (code === undefined) return undefined
    const masked = mask(code, { jsx: false, keepStrings: true })
    const found =
      name === "default"
        ? DEFAULT_COMPONENT.exec(masked)
        : new RegExp(
            `(?<![\\w$.])export\\s+const\\s+${name.replace(/\$/g, "\\$")}\\s*=\\s*componentQrl\\(\\s*q_(s_\\w+)\\s*\\)`,
          ).exec(masked)
    return found?.[1]
  }

  const uses = new Map<string, Set<string>>()
  const usesOf = (path: string): Set<string> => {
    const known = uses.get(path)
    if (known) return known
    const symbols = new Set<string>()
    uses.set(path, symbols)
    for (const { path: to, names } of infoOf(path).imports) {
      if (!reaching.has(to)) continue
      for (const name of names) {
        const found = name === "*" ? { path: to, name } : definer(to, name, new Set())
        if (found) for (const symbol of useOf(found.path, found.name)) symbols.add(symbol)
      }
    }
    return symbols
  }

  const used = new Map<string, Set<string>>()
  const useOf = (path: string, name: string): Set<string> => {
    const id = `${path}\0${name}`
    const known = used.get(id)
    if (known) return known
    const symbols = new Set<string>()
    used.set(id, symbols)
    if (!reaching.has(path)) return symbols
    const add = (more: Iterable<string>) => {
      for (const symbol of more) symbols.add(symbol)
    }
    const component = name === "*" ? undefined : componentOf(path, name)
    if (component !== undefined) {
      symbols.add(component)
      return symbols
    }
    add(components.get(path) ?? [])
    add(usesOf(path))
    if (name === "*") {
      const info = infoOf(path)
      for (const star of info.stars) add(useOf(star, "*"))
      for (const { path: to, imported } of info.named.values()) add(useOf(to, imported))
    }
    return symbols
  }

  const edges = new Map<string, Set<string>>()
  const link = (from: string, symbols: Iterable<string>) => {
    const key = keyOf.get(from)
    if (key === undefined) return
    for (const symbol of symbols) {
      const target = keyOf.get(pathOf.get(symbol) ?? "")
      if (target === undefined || target === key) continue
      if (!edges.has(key)) edges.set(key, new Set())
      edges.get(key)!.add(target)
    }
  }
  for (const [file, symbols] of components) {
    if (!infoOf(file).locals.has("default")) continue
    const own = componentOf(file, "default")
    link(file, own === undefined ? symbols : [own])
  }
  for (const [path, segment] of segments) {
    if (!renders(segment)) continue
    if (segment.parent !== null) {
      const holder = pathOf.get(segment.parent)
      if (holder !== undefined) link(holder, [segment.symbol])
    }
    if (!keyOf.has(path)) continue
    link(path, usesOf(path))
    const held = [...segment.code.matchAll(QRL)].map((found) => found[3]!)
    link(
      path,
      held.filter((symbol) => {
        const target = segments.get(pathOf.get(symbol) ?? "")
        return target !== undefined && renders(target)
      }),
    )
  }
  return Object.fromEntries([...edges].map(([key, targets]) => [key, [...targets].sort()]))
}

function readSource(path: string): string | undefined {
  if (!SOURCE.test(path)) return undefined
  try {
    return readFileSync(path, "utf8")
  } catch {
    return undefined
  }
}
