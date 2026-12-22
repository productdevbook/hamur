import { readdir } from "node:fs/promises"
import { dirname, join, relative, resolve } from "node:path"
import type { Layout, RouteRecord } from "./types.ts"
import { loadFields, oldFileError } from "./page-modules.ts"
import { NO_IGNORE, type Ignore } from "./ignore.ts"
import { exportedNames, misplacedExport, misplacedExportError, ScanError } from "./pages.ts"
import { pageSourceOf } from "./markdown-pages.ts"
import { slashPath } from "../shared/slash-path.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const IGNORED_FILE = /\.(test|spec)\.[^/]+$|\.d\.ts$/
const LOADER_FILE = /^(.+)\.load\.(?:ts|mts|js|mjs)$/
const LAYOUT_NAME = /\blayout\s*:\s*(["'`])([^"'`]+)\1/g

export interface ScanLayoutsOptions {
  layoutsDir: string
  extensions: string[]
  /** The paths in layout loader errors are relative to it. */
  rootDir?: string
  ignore?: Ignore
}

/** `app/layouts/<name>.load.ts` beside a layout gives it a loader; that file is never a layout. */
export async function scanLayouts({
  layoutsDir,
  extensions,
  rootDir,
  ignore = NO_IGNORE,
}: ScanLayoutsOptions): Promise<Layout[]> {
  let entries
  try {
    entries = await readdir(layoutsDir, { withFileTypes: true })
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  const byLength = [...extensions].sort((a, b) => b.length - a.length)
  const layouts = new Map<string, Layout>()
  const loaders: Array<{ name: string; file: string }> = []
  const shownFile = (file: string) => slashPath(rootDir ? relative(rootDir, file) : file)
  for (const entry of entries.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    if (
      !entry.isFile() ||
      entry.name.startsWith(ignore.prefix) ||
      entry.name.startsWith(".") ||
      IGNORED_FILE.test(entry.name) ||
      ignore.ignored(join(layoutsDir, entry.name))
    )
      continue
    const old = oldFileError(entry.name, (name) => shownFile(join(layoutsDir, name)))
    if (old) throw old
    const loader = LOADER_FILE.exec(entry.name)
    if (loader) {
      loaders.push({ name: loader[1]!, file: join(layoutsDir, entry.name) })
      continue
    }
    const extension = byLength.find((ext) => entry.name.endsWith(ext))
    if (!extension) continue
    const name = entry.name.slice(0, -extension.length)
    const file = join(layoutsDir, entry.name)
    const misplaced = misplacedExport(await exportedNames(file))
    if (misplaced) {
      const shown = shownFile(file)
      throw misplacedExportError(shown, shown.slice(0, -extension.length), misplaced)
    }
    const existing = layouts.get(name)
    if (existing)
      throw new ScanError("HAMUR_E1086", diagnostic("HAMUR_E1086", { name, first: existing.file, second: file }))
    layouts.set(name, { name, file })
  }
  for (const { name, file } of loaders) {
    const layout = layouts.get(name)
    if (!layout) throw new ScanError("HAMUR_E1087", diagnostic("HAMUR_E1087", { file: shownFile(file) }))
    if (layout.loader)
      throw new ScanError(
        "HAMUR_E1088",
        diagnostic("HAMUR_E1088", { layout: layout.file, first: layout.loader, second: file }),
      )
    const { searchKeys, hasLoader, blocking } = await loadFields(file, rootDir)
    if (!hasLoader) throw new ScanError("HAMUR_E1089", diagnostic("HAMUR_E1089", { file: shownFile(file) }))
    layout.loader = file
    layout.sharedLoader = true
    if (searchKeys) layout.searchKeys = searchKeys
    if (blocking === false) layout.blocking = blocking
  }
  return [...layouts.values()]
}

/** `app/app.<ext>`: the first adapter extension that exists, from the app only, not its layers. */
export async function scanAppRoot({
  srcDir,
  extensions,
}: {
  srcDir: string
  extensions: string[]
}): Promise<string | undefined> {
  for (const extension of extensions) {
    const file = join(srcDir, `app${extension}`)
    if (await Bun.file(file).exists()) return file
  }
  return undefined
}

/** Layout names written as `layout: "<name>"` in page sources that no layout file provides. */
export async function unknownLayouts(routes: RouteRecord[], layouts: Layout[], rootDir: string): Promise<string[]> {
  const known = new Set(layouts.map((layout) => layout.name))
  const warnings: string[] = []
  const visit = async (records: RouteRecord[]) => {
    for (const route of records) {
      const source = pageSourceOf(
        route.file,
        await Bun.file(route.file).text(),
        slashPath(relative(rootDir, route.file)),
      )
      for (const match of source.matchAll(LAYOUT_NAME)) {
        if (!known.has(match[2]!))
          warnings.push(diagnostic("HAMUR_W1190", { file: slashPath(relative(rootDir, route.file)), name: match[2]! }))
      }
      await visit(route.children)
    }
  }
  await visit(routes)
  return warnings
}

const LAYOUT_OBJECT = /\blayout\s*:\s*\{\s*name\s*:\s*(["'`])([^"'`]+)\1/g
const RELATIVE_IMPORT = /\bfrom\s*(["'])(\.{1,2}\/[^"']+)\1/g
const LAYOUT_SET = /\bsetPageLayout\s*\(\s*(["'`])([^"'`]+)\1|\.layout\s*=\s*(["'`])([^"'`]+)\3/g

/**
 * A layout no page `meta.layout`, folder config, route rule `appLayout` or route middleware names, and that is not
 * `default`: `app/layouts/admin.tsx is never used`. The route middleware read are the modules' and the files a page or folder config
 * imports by a relative path.
 */
export async function unusedLayouts(
  routes: RouteRecord[],
  layouts: Layout[],
  rootDir: string,
  appLayouts: readonly string[],
  middlewareFiles: readonly string[],
): Promise<string[]> {
  const used = new Set<string>(["default", ...appLayouts])
  const read = (file: string) =>
    Bun.file(file)
      .text()
      .catch(() => "")
  const names = (text: string) => {
    for (const match of text.matchAll(LAYOUT_NAME)) used.add(match[2]!)
    for (const match of text.matchAll(LAYOUT_OBJECT)) used.add(match[2]!)
    for (const match of text.matchAll(LAYOUT_SET)) used.add((match[2] ?? match[4])!)
  }
  const imported = new Set<string>()
  const source = (file: string, text: string) => {
    names(text)
    for (const match of text.matchAll(RELATIVE_IMPORT)) imported.add(resolve(dirname(file), match[2]!))
  }
  // Localized routes share pages, and siblings share folder configs. An edit starts a fresh scan.
  const pages = new Set<string>()
  const configs = new Set<string>()
  const visit = (records: RouteRecord[]) => {
    for (const route of records) {
      pages.add(route.file)
      for (const file of route.folderConfig ?? []) configs.add(file)
      visit(route.children)
      for (const slot of Object.values(route.slots ?? {})) {
        visit(slot.routes)
        visit(slot.intercepts)
      }
    }
  }
  visit(routes)

  // Bound the text held at once and parse in route order so the first Markdown error stays the same.
  const scan = async (files: Set<string>, consume: (file: string, text: string) => void) => {
    const paths = [...files]
    const batch = 64
    for (let i = 0; i < paths.length; i += batch) {
      const group = paths.slice(i, i + batch)
      const texts = await Promise.all(group.map(read))
      for (const [index, file] of group.entries()) consume(file, texts[index]!)
    }
  }
  await scan(pages, (file, text) => source(file, pageSourceOf(file, text, slashPath(relative(rootDir, file)))))
  await scan(configs, source)
  await scan(new Set([...middlewareFiles, ...imported]), (_, text) => names(text))
  return layouts
    .filter((layout) => !used.has(layout.name))
    .map((layout) => `${slashPath(relative(rootDir, layout.file))} is never used`)
}
