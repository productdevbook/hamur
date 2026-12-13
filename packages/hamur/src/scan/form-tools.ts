import { readFileSync } from "node:fs"
import { dirname, relative, sep } from "node:path"
import { transpiledScripts } from "./page-meta.ts"
import { ScanError } from "./pages.ts"
import type { Layout, RouteRecord, ToolEntry } from "./types.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const TOOLNAME = /\btoolname\s*=\s*(?:"([^"\n]*)"|'([^'\n]*)'|\{\s*(?:"([^"\n]*)"|'([^'\n]*)'|`([^`$\n]*)`)\s*\})/g
const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const LAYOUT_KEY = /\blayout\s*:\s*(?:["']([\w-]+)["']|(false))/
const importScanner = new Bun.Transpiler({ loader: "js" })

export interface FormToolsInput {
  rootDir: string
  routes: RouteRecord[]
  layouts: Layout[]
  appRoot?: string
  tools: ToolEntry[]
}

interface Occurrence {
  name: string
  file: string
  line: number
}

interface FileRead {
  occurrences: Occurrence[]
  imports: string[]
}

const files = new Map<string, FileRead>()

function readFile(file: string): FileRead {
  const source = readFileSync(file, "utf8")
  const occurrences: Occurrence[] = []
  for (const match of source.matchAll(TOOLNAME)) {
    const name = match[1] ?? match[2] ?? match[3] ?? match[4] ?? match[5]!
    occurrences.push({ name, file, line: source.slice(0, match.index).split("\n").length })
  }
  const imports = transpiledScripts(file, source).flatMap((code) =>
    importScanner.scan(code).imports.map(({ path }) => path),
  )
  return { occurrences, imports }
}

function read(file: string): FileRead {
  let found = files.get(file)
  if (!found) files.set(file, (found = readFile(file)))
  return found
}

function resolveImport(specifier: string, from: string, rootDir: string): string | undefined {
  if (specifier.includes("?")) return undefined
  let path: string
  try {
    path = Bun.resolveSync(specifier, dirname(from))
  } catch {
    return undefined
  }
  return SOURCE_FILE.test(path) && path.startsWith(rootDir + sep) && !path.includes(`${sep}node_modules${sep}`)
    ? path
    : undefined
}

function graphOf(roots: string[], rootDir: string): Occurrence[] {
  const seen = new Set<string>()
  const found: Occurrence[] = []
  const queue = [...roots]
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (seen.has(file)) continue
    seen.add(file)
    let contents: FileRead
    try {
      contents = read(file)
    } catch {
      continue
    }
    found.push(...contents.occurrences)
    for (const specifier of contents.imports) {
      const next = resolveImport(specifier, file, rootDir)
      if (next) queue.push(next)
    }
  }
  return found
}

function layoutFileOf(page: string, layouts: Layout[]): string | undefined {
  let source: string
  try {
    source = readFileSync(page, "utf8")
  } catch {
    return undefined
  }
  const key = LAYOUT_KEY.exec(source)
  if (key?.[2]) return undefined
  return layouts.find((layout) => layout.name === (key?.[1] ?? "default"))?.file
}

function chainsOf(
  routes: RouteRecord[],
  parents: RouteRecord[] = [],
): Array<{ route: RouteRecord; parents: RouteRecord[] }> {
  return routes.flatMap((route) => [{ route, parents }, ...chainsOf(route.children, [...parents, route])])
}

/** The literal `toolname` attributes of each page's static import graph; a duplicate in one graph throws, a name that is also an `app/tools/` tool is returned as a warning. */
export function checkFormTools({ rootDir, routes, layouts, appRoot, tools }: FormToolsInput): string[] {
  files.clear()
  const shown = (occurrence: Occurrence) => `${slashPath(relative(rootDir, occurrence.file))}:${occurrence.line}`
  const all = new Map<string, Occurrence>()
  for (const { route, parents } of chainsOf(routes)) {
    const layout = layoutFileOf(route.file, layouts)
    const roots = [
      route.file,
      ...(layout ? [layout] : []),
      ...[...parents].reverse().map((parent) => parent.file),
      ...(appRoot ? [appRoot] : []),
    ]
    const first = new Map<string, Occurrence>()
    for (const occurrence of graphOf(roots, rootDir)) {
      all.set(shown(occurrence), occurrence)
      const earlier = first.get(occurrence.name)
      if (earlier && shown(earlier) !== shown(occurrence))
        throw new ScanError(
          "HAMUR_E1122",
          diagnostic("HAMUR_E1122", {
            name: occurrence.name,
            route: route.path,
            first: shown(earlier),
            second: shown(occurrence),
          }),
        )
      first.set(occurrence.name, occurrence)
    }
  }
  return [...all.values()].flatMap((occurrence) => {
    const tool = tools.find(({ name }) => name === occurrence.name)
    return tool
      ? [
          `Form toolname "${occurrence.name}" (${shown(occurrence)}) has the name of the WebMCP tool ${slashPath(relative(rootDir, tool.path))}; the browser keeps whichever registers first`,
        ]
      : []
  })
}
