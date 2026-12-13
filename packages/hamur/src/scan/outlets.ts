import { readFileSync } from "node:fs"
import { dirname, sep } from "node:path"
import { outletMessage } from "../shared/dev-warnings.ts"
import { isMarkdownPage } from "./markdown-pages.ts"
import { transpiledScripts } from "./page-meta.ts"
import type { RouteRecord } from "./types.ts"

const SOURCE_FILE = /\.(?:[cm]?[jt]sx?|vue|svelte)$/
const PAGE_RENDERS = /outlet|children|slot/i
const FILE_RENDERS = /outlet/i
const PACKAGE = /^(?:@[\w.-]+\/)?[\w.-]+(?:\/|$)|^(?:node|bun):/
const importScanner = new Bun.Transpiler({ loader: "js" })

const isPackage = (specifier: string): boolean => !specifier.startsWith(".") && PACKAGE.test(specifier)

/** The file an import reaches, `undefined` when it is a package or not code, `null` when a local import does not resolve. */
function follow(specifier: string, from: string, rootDir: string): string | undefined | null {
  if (specifier.includes("?")) return undefined
  let path: string
  try {
    path = Bun.resolveSync(specifier, dirname(from))
  } catch {
    return isPackage(specifier) ? undefined : null
  }
  if (!SOURCE_FILE.test(path) || path.includes(`${sep}node_modules${sep}`)) return undefined
  return isPackage(specifier) && !path.startsWith(rootDir + sep) ? undefined : path
}

/** True when neither the page nor any file it imports can render an `Outlet`; false when one can, or the build cannot tell. */
function hidesChildren(page: string, rootDir: string): boolean {
  const seen = new Set<string>()
  const queue = [page]
  for (let file = queue.shift(); file !== undefined; file = queue.shift()) {
    if (seen.has(file)) continue
    seen.add(file)
    let source: string
    try {
      source = readFileSync(file, "utf8")
    } catch {
      return false
    }
    if ((file === page ? PAGE_RENDERS : FILE_RENDERS).test(source)) return false
    for (const code of transpiledScripts(file, source))
      for (const { path } of importScanner.scan(code).imports) {
        const next = follow(path, file, rootDir)
        if (next === null) return false
        if (next) queue.push(next)
      }
  }
  return true
}

/**
 * One warning for each page that has child pages and renders no `Outlet`, so shows its own page at their paths.
 * The page is judged by its own text and the text of the files it imports, packages aside. An import the build cannot
 * resolve may render the `Outlet`, and then the page is not judged.
 */
export function hiddenOutlets(routes: RouteRecord[], rootDir: string): Array<{ parent: string; child: string }> {
  const warnings: Array<{ parent: string; child: string }> = []
  const visit = (records: RouteRecord[]) => {
    for (const route of records) {
      const child = route.children[0]
      if (child && (isMarkdownPage(route.file) || hidesChildren(route.file, rootDir)))
        warnings.push({ parent: route.name, child: child.name })
      visit(route.children)
    }
  }
  visit(routes)
  return warnings
}

export function hiddenChildren(routes: RouteRecord[], rootDir: string): string[] {
  return hiddenOutlets(routes, rootDir).map(({ parent, child }) => outletMessage(parent, child))
}
