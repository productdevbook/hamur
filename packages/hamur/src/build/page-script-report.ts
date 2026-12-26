import { relative } from "node:path"
import type { RouteRecord } from "../scan/types.ts"
import type { HamurContext, PageScriptEntry } from "./context.ts"
import { leaves } from "./prerender.ts"
import { fromRealPath, metafilePath, namespaceFile, realPath } from "./paths.ts"
import { QUERY_NAMESPACE, pageScriptSources } from "./query.ts"
import { literalMetaLayout } from "./typegen-pages.ts"

const PREFIX = `${QUERY_NAMESPACE}:`
const SUFFIX = "?script"
const NAMESPACED = /^[a-z][a-z-]+:/

/** The module a metafile input is: its real file, or the key of a module of a namespace. */
const nodeOf = (key: string): string => (NAMESPACED.test(key) ? key : realPath(metafilePath(key)))

/** Each page route by name with the files of its chain, the page last, and the literal `meta.layout` the chain sets. */
async function chainsOf(
  routes: RouteRecord[],
  parents: string[] = [],
  layout?: string | false,
  found = new Map<string, { files: string[]; layout: string | false | undefined }>(),
) {
  for (const route of routes) {
    const files = [...parents, route.file]
    let own = layout
    for (const file of [...(route.folderConfig ?? []), route.file]) own = (await literalMetaLayout(file)) ?? own
    found.set(route.name, { files, layout: own })
    await chainsOf(route.children, files, own, found)
  }
  return found
}

/**
 * By route name, the page scripts the import graph of the server build reaches from the route's page, the pages of its chain, the app
 * root and its layout (the literal `meta.layout`, else `default`), each once, in the order found. Nothing of the app runs.
 */
export async function routePageScripts(
  hamur: HamurContext,
  metafile: Bun.BuildMetafile,
  sources = pageScriptSources(hamur),
): Promise<Record<string, PageScriptEntry[]>> {
  const { rootDir } = hamur.options
  if (!sources.size) return {}
  const edges = new Map<string, string[]>()
  for (const [key, { imports }] of Object.entries(metafile.inputs))
    edges.set(
      nodeOf(key),
      imports.filter((item) => !item.external).map((item) => nodeOf(item.path)),
    )
  const shown = fromRealPath([rootDir])
  const scriptOf = (node: string): string | undefined =>
    node.startsWith(PREFIX) && node.endsWith(SUFFIX)
      ? realPath(namespaceFile(rootDir, node.slice(PREFIX.length, -SUFFIX.length)))
      : undefined

  const reached = new Map<string, string[]>()
  const reach = (file: string): string[] => {
    const root = realPath(file)
    const known = reached.get(root)
    if (known) return known
    const found: string[] = []
    const seen = new Set([root])
    const stack = [root]
    while (stack.length) {
      const node = stack.pop()!
      const script = scriptOf(node)
      if (script !== undefined && sources.has(script)) found.push(script)
      for (const next of edges.get(node) ?? []) {
        if (seen.has(next)) continue
        seen.add(next)
        stack.push(next)
      }
    }
    reached.set(root, found)
    return found
  }

  const layouts = new Map(hamur.layouts.map((layout) => [layout.name, layout.file]))
  const out: Record<string, PageScriptEntry[]> = {}
  const chains = await chainsOf(hamur.routes)
  for (const route of leaves(hamur.routes)) {
    const { files, layout } = chains.get(route.name)!
    const name = layout === undefined ? "default" : layout
    const layoutFile = name === false ? undefined : layouts.get(name)
    const roots = [...files, ...(hamur.appRoot ? [hamur.appRoot] : []), ...(layoutFile ? [layoutFile] : [])]
    const list: PageScriptEntry[] = []
    const seen = new Set<string>()
    for (const script of roots.flatMap(reach)) {
      if (seen.has(script)) continue
      seen.add(script)
      const src = sources.get(script)!
      list.push({
        source: relative(rootDir, shown(script)).split("\\").join("/"),
        ...(src.startsWith("data:") ? {} : { url: src }),
      })
    }
    if (list.length) out[route.name] = list
  }
  return out
}
