import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { serverPageName } from "../app/server-component.ts"
import { serverPageOf } from "../scan/page-meta.ts"
import { ScanError } from "../scan/pages.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { Adapter } from "../adapter/types.ts"
import type { HamurContext } from "./context.ts"
import { relativeImports, type BuildTarget } from "./vfs.ts"
import { isIslandPage, islandPageFile } from "./islands.ts"
import { importPath } from "./paths.ts"
import { mdxMarkdownPage, type MdxMarkdownPage } from "./mdx.ts"
import { isMdxPage } from "../scan/markdown-pages.ts"

const SCRIPT_FILE = /\.[cm]?[jt]sx?$/
const COMPONENT_FILE = /\.(?:svelte|vue|astro)$/
const SCRIPT_BLOCK = /(<script\b[^>]*>)([\s\S]*?)(<\/script>)/g

/** `given` with its imports relative to `path`: the whole of a script file, only the script blocks of a component file, nothing else. */
function relativeTo(given: string, path: string): string {
  if (SCRIPT_FILE.test(path)) return relativeImports(given, path)
  if (!COMPONENT_FILE.test(path)) return given
  return given.replace(
    SCRIPT_BLOCK,
    (_, open: string, body: string, close: string) => open + relativeImports(body, path) + close,
  )
}

/** Writes `contents` to `path` when the file holds something else, through a renamed temporary file, so a compile plugin reads it whole. */
export function writeGenerated(path: string, given: string): string {
  const contents = relativeTo(given, path)
  let written: string | undefined
  try {
    written = readFileSync(path, "utf8")
  } catch {}
  if (written !== contents) {
    mkdirSync(dirname(path), { recursive: true })
    const temporary = `${path}.${process.pid}-${Math.random().toString(36).slice(2)}.tmp`
    writeFileSync(temporary, contents)
    renameSync(temporary, path)
  }
  return path
}

const records = (routes: RouteRecord[]): RouteRecord[] =>
  routes.flatMap((route) => [
    route,
    ...records(route.children),
    ...Object.values(route.slots ?? {}).flatMap((slot) => [...records(slot.routes), ...records(slot.intercepts)]),
  ])

const prepared = new WeakMap<HamurContext, Map<string, MdxMarkdownPage>>()

/** Compiles each server-only MDX page, so `pageComponentFile` can write its `markdownPage` into the browser's module. */
export async function prepareServerOnlyPages(hamur: HamurContext): Promise<void> {
  const pages = new Map<string, MdxMarkdownPage>()
  for (const route of records(hamur.routes))
    if (wrapsServerPage(hamur, route) && isMdxPage(route.file))
      pages.set(route.file, await mdxMarkdownPage(hamur, route.file))
  prepared.set(hamur, pages)
}

/** The files of the pages built as server-only pages. */
export function serverPageFiles(hamur: HamurContext): Set<string> {
  return new Set(
    records(hamur.routes)
      .filter((route) => wrapsServerPage(hamur, route))
      .map((route) => route.file),
  )
}

/** Writes the browser module of each server-only MDX page among the saved `files` again with the headings and frontmatter they have now. */
export async function refreshServerOnlyPages(hamur: HamurContext, files: string[]): Promise<void> {
  const pages = prepared.get(hamur)
  if (!pages) return
  for (const route of records(hamur.routes)) {
    if (!files.includes(route.file) || !wrapsServerPage(hamur, route) || !isMdxPage(route.file)) continue
    try {
      pages.set(route.file, await mdxMarkdownPage(hamur, route.file))
    } catch {
      continue // the server rebuild for the same save reports a page that does not compile
    }
    pageComponentFile(hamur, route, "client")
  }
}

/** A server-only page needs the adapter's server-only component wrapper; html renders its pages on the server already. */
export function checkServerOnlyPages(
  routes: RouteRecord[],
  adapter: Adapter,
  framework: string,
  rootDir: string,
): void {
  if (adapter.serverComponent || framework === "html") return
  const page = records(routes).find((route) => route.serverOnly)
  if (page)
    throw new ScanError(
      "HAMUR_E1126",
      `meta.serverOnly in ${relative(rootDir, page.file)} needs server-only components, which the ${adapter.name} adapter does not render yet`,
    )
}

/** Whether `route` is built as a server-only page: its import is the adapter's wrapper, not the page file. */
export function wrapsServerPage(hamur: HamurContext, route: RouteRecord): boolean {
  return route.serverOnly === true && hamur.adapter?.serverComponent !== undefined
}

/**
 * The module `#hamur/routes` imports for the page of `route`. A server-only page's is the adapter's server-only component
 * module for `page:<route name>`: on the server with the page's `meta`, in the browser with the `meta` the scan read as a literal and
 * the stylesheets the page file imports, so the client build never reads the page file or anything it imports.
 */
export function pageComponentFile(hamur: HamurContext, route: RouteRecord, target: BuildTarget): string {
  if (target === "client" && isIslandPage(hamur, route)) return islandPageFile(hamur, route)
  if (!wrapsServerPage(hamur, route)) return route.file
  const { contents, extension } = hamur.adapter.serverComponent!.module({
    name: serverPageName(route.name),
    target,
    ...(target === "server" ? { file: route.file } : {}),
  })
  const path = join(
    hamur.options.buildDir,
    "server-pages",
    `${route.name.replace(/[^\w-]/g, "_")}-${Bun.hash(relative(hamur.options.rootDir, route.file)).toString(36)}-${target}${extension}`,
  )
  const q = JSON.stringify
  let own: string
  if (target === "server")
    own = `export { meta${isMdxPage(route.file) ? ", markdownPage" : ""} } from ${q(importPath(path, route.file))};\n`
  else {
    const markdownPage = prepared.get(hamur)?.get(route.file)
    if (isMdxPage(route.file) && !markdownPage)
      throw new Error(
        `${relative(hamur.options.rootDir, route.file)}: its headings were not read before its browser module was written`,
      )
    const { meta, css } = serverPageOf(
      route.file,
      readFileSync(route.file, "utf8"),
      relative(hamur.options.rootDir, route.file),
    )
    own = `${css.map((spec) => `import ${q(spec.startsWith(".") ? importPath(path, join(dirname(route.file), spec)) : spec)};\n`).join("")}export const meta = ${q(meta)};\n${markdownPage ? `export const markdownPage = ${q(markdownPage)};\n` : ""}`
  }
  return writeGenerated(path, `${contents}${own}`)
}

/** A server-only page whose route rules turn its server render off fails the build, as its markup would never exist. */
export function checkServerOnlyRules(hamur: HamurContext): void {
  const rules = createRouteRules(hamur.routeRules)
  for (const route of records(hamur.routes)) {
    if (!route.serverOnly) continue
    const shown = relative(hamur.options.rootDir, route.file)
    if (hamur.options.ssr !== true)
      throw new ScanError(
        "HAMUR_E1065",
        `${shown} sets meta.serverOnly, but ssr is ${JSON.stringify(hamur.options.ssr)}; a server-only page is its server render`,
      )
    const ssr = rules.match(route.path).rule.ssr
    if (ssr === false || ssr === "data-only")
      throw new ScanError(
        "HAMUR_E1065",
        `${shown} sets meta.serverOnly, but a route rule sets ssr: ${JSON.stringify(ssr)} on ${route.path}; a server-only page is its server render`,
      )
  }
}
