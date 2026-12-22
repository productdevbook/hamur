import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs"
import { dirname, isAbsolute, join, relative } from "node:path"
import { serverPageName } from "../app/server-component.ts"
import { serverPageOf } from "../scan/page-meta.ts"
import { ScanError } from "../scan/pages.ts"
import { createRouteRules } from "../shared/route-rules.ts"
import type { RouteRecord } from "../scan/types.ts"
import type { ComponentEntry } from "../scan/components.ts"
import type { Adapter } from "../adapter/types.ts"
import type { HamurContext } from "./context.ts"
import { relativeFileImports, type BuildTarget } from "./vfs.ts"
import { islandPageFile, leavesClient } from "./islands.ts"
import { importPath } from "./paths.ts"
import { mdxMarkdownPage, type MdxMarkdownPage } from "./mdx.ts"
import { isMdxPage } from "../scan/markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** Writes `contents` to `path` when the file holds something else, through a renamed temporary file, so a compile plugin reads it whole. */
export function writeGenerated(path: string, given: string): string {
  const contents = relativeFileImports(given, path)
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

const styles = new WeakMap<HamurContext, ReadonlyMap<string, readonly string[]>>()

/** The pages whose client module stands for the page file: each one the client build leaves out and each server-only page. */
export const generatedPages = (hamur: HamurContext): RouteRecord[] =>
  records(hamur.routes).filter((route) => leavesClient(hamur, route) || wrapsServerPage(hamur, route))

/** Keeps the stylesheets of each page file for `pageComponentFile`; returns the pages whose list is another than before. */
export function setPageStyles(hamur: HamurContext, lists: ReadonlyMap<string, readonly string[]>): RouteRecord[] {
  const before = styles.get(hamur)
  styles.set(hamur, lists)
  return generatedPages(hamur).filter(
    ({ file }) => JSON.stringify(before?.get(file) ?? []) !== JSON.stringify(lists.get(file) ?? []),
  )
}

/** The stylesheets of the page, server-only component or server island `file`, in cascade order, as import specifiers. */
export const styleListOf = (hamur: HamurContext, file: string): readonly string[] => styles.get(hamur)?.get(file) ?? []

/** One import of the module at `path` per stylesheet of the page `file`, in cascade order. */
export const styleImports = (hamur: HamurContext, path: string, file: string): string =>
  styleListOf(hamur, file)
    .map((id) => `import ${JSON.stringify(isAbsolute(id) ? importPath(path, id) : id)};\n`)
    .join("")

/** A server-only component, a server island or a component a document names, whose stylesheets reach the browser through no page's module. */
export interface ServerStyleEntry {
  kind: "component" | "island" | "document"
  name: string
  /** The component's own file, which its list is kept under. */
  file: string
}

const serverRendered = (hamur: HamurContext): ServerStyleEntry[] => [
  ...(hamur.adapter?.serverComponent === undefined
    ? []
    : (hamur.serverComponents ?? []).map(({ name, file }): ServerStyleEntry => ({ kind: "component", name, file }))),
  ...(hamur.serverIslands ?? []).map(({ name, file }): ServerStyleEntry => ({ kind: "island", name, file })),
]

/** The components documents name, when the build may render one whose chunk the client build does not hold; all of them in dev, whose client entry imports their stylesheets. */
export const documentStyleEntries = (hamur: HamurContext): ServerStyleEntry[] => {
  const components = hamur.documentComponents ?? []
  if (!components.length) return []
  const needed =
    hamur.options.dev ||
    !hamur.options.app.scripts ||
    generatedPages(hamur).length > 0 ||
    serverRendered(hamur).length > 0
  return needed ? components.map(({ name, file }) => ({ kind: "document", name, file })) : []
}

/** The server-only components, the server islands and the components documents name. */
export const serverStyleEntries = (hamur: HamurContext): ServerStyleEntry[] => [
  ...serverRendered(hamur),
  ...documentStyleEntries(hamur),
]

/**
 * The module the styles pass builds for `entry`: the own file of a server island or a document's component, and for a server-only component a module of
 * its folder that imports the file, which the import guard hands to the build as it hands it to the component's server wrapper.
 */
export function serverStyleSource(hamur: HamurContext, { kind, name, file }: ServerStyleEntry): string {
  if (kind !== "component") return file
  return writeGenerated(
    join(hamur.options.buildDir, "server-components", `${name}-styles.js`),
    `import ${JSON.stringify(file)};\n`,
  )
}

/** The module the client build takes as an entry for the stylesheets of `entry`, with no code; `undefined` for an entry with none. */
export function serverStyleModule(hamur: HamurContext, { kind, name, file }: ServerStyleEntry): string | undefined {
  if (!styleListOf(hamur, file).length) return undefined
  const path = join(hamur.options.buildDir, "server-styles", `${kind}-${name}.js`)
  return writeGenerated(path, `${styleImports(hamur, path, file)}export default null;\n`)
}

/** The imports of the stylesheets of every server island, for a module that is not a file, as the dev client entry is; the build links them through each island's own entry. */
export const serverIslandStyleImports = (hamur: HamurContext): string[] =>
  (hamur.serverIslands ?? []).flatMap(({ file }) =>
    styleListOf(hamur, file).map((id) => `import ${JSON.stringify(id)};`),
  )

/** The same of every component a document may name, for the dev client entry and the entry of a single client bundle. */
export const documentStyleImports = (hamur: HamurContext): string[] =>
  documentStyleEntries(hamur).flatMap(({ file }) =>
    styleListOf(hamur, file).map((id) => `import ${JSON.stringify(id)};`),
  )

/**
 * The adapter's module for a server-only component in the build for `target`, written under `<buildDir>/server-components` so
 * its compile plugin reads it as a file. The browser's imports the stylesheets of the component's server render.
 */
export function serverComponentFile(hamur: HamurContext, entry: ComponentEntry, target: BuildTarget): string {
  const { contents, extension } = hamur.adapter.serverComponent!.module({
    name: entry.name,
    target,
    ...(target === "server" ? { file: entry.file } : {}),
  })
  const path = join(hamur.options.buildDir, "server-components", `${entry.name}-${target}${extension}`)
  return writeGenerated(path, target === "client" ? `${contents}${styleImports(hamur, path, entry.file)}` : contents)
}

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
  const page = records(routes).find((route) => route.serverOnly && !route.islands)
  if (page)
    throw new ScanError(
      "HAMUR_E1126",
      diagnostic("HAMUR_E1126", { file: slashPath(relative(rootDir, page.file)), adapter: adapter.name }),
    )
}

/** Whether `route` is built as a server-only page: its import is the adapter's wrapper, not the page file. An island page renders on the server only already. */
export function wrapsServerPage(hamur: HamurContext, route: RouteRecord): boolean {
  return route.serverOnly === true && !route.islands && hamur.adapter?.serverComponent !== undefined
}

/**
 * The module `#hamur/routes` imports for the page of `route`. A server-only page's is the adapter's server-only component
 * module for `page:<route name>`: on the server with the page's `meta`, and its `reads` when one calls a function of `app/`, in the browser with the `meta` the scan read as a literal and
 * the stylesheets its server render uses, so the client build never reads the page file or anything it imports.
 */
export function pageComponentFile(hamur: HamurContext, route: RouteRecord, target: BuildTarget): string {
  if (target === "client" && leavesClient(hamur, route)) return islandPageFile(hamur, route)
  if (!wrapsServerPage(hamur, route)) return route.file
  const { contents, extension } = hamur.adapter.serverComponent!.module({
    name: serverPageName(route.name),
    target,
    ...(target === "server" ? { file: route.file } : {}),
  })
  const path = join(
    hamur.options.buildDir,
    "server-pages",
    `${route.name.replace(/[^\w-]/g, "_")}-${Bun.hash(slashPath(relative(hamur.options.rootDir, route.file))).toString(36)}-${target}${extension}`,
  )
  const q = JSON.stringify
  let own: string
  if (target === "server") {
    const callsApp = Object.values(route.reads ?? {}).some(({ h }) => h === undefined)
    own = `export { meta${isMdxPage(route.file) ? ", markdownPage" : ""}${callsApp ? ", reads" : ""} } from ${q(importPath(path, route.file))};\n`
  } else {
    const markdownPage = prepared.get(hamur)?.get(route.file)
    if (isMdxPage(route.file) && !markdownPage)
      throw new Error(
        `${slashPath(relative(hamur.options.rootDir, route.file))}: its headings were not read before its browser module was written`,
      )
    const meta = serverPageOf(
      route.file,
      readFileSync(route.file, "utf8"),
      slashPath(relative(hamur.options.rootDir, route.file)),
    )
    own = `${styleImports(hamur, path, route.file)}export const meta = ${q(meta)};\n${markdownPage ? `export const markdownPage = ${q(markdownPage)};\n` : ""}`
  }
  return writeGenerated(path, `${contents}${own}`)
}

/** A server-only page whose route rules turn its server render off fails the build, as its markup would never exist. */
export function checkServerOnlyRules(hamur: HamurContext): void {
  const rules = createRouteRules(hamur.routeRules, hamur.options.app.caseSensitive)
  for (const route of records(hamur.routes)) {
    if (!route.serverOnly) continue
    const shown = slashPath(relative(hamur.options.rootDir, route.file))
    if (hamur.options.ssr !== true)
      throw new ScanError(
        "HAMUR_E1065",
        diagnostic("HAMUR_E1065", { file: shown, reason: `, but ssr is ${JSON.stringify(hamur.options.ssr)}` }),
      )
    const ssr = rules.match(route.path).rule.ssr
    if (ssr === false || ssr === "data-only")
      throw new ScanError(
        "HAMUR_E1065",
        diagnostic("HAMUR_E1065", {
          file: shown,
          reason: `, but a route rule sets ssr: ${JSON.stringify(ssr)} on ${route.path}`,
        }),
      )
  }
}
