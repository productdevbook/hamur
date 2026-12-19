import { existsSync } from "node:fs"
import { readdir } from "node:fs/promises"
import { basename, join, relative, resolve, sep } from "node:path"
import type { Layer, ResolvedConfig } from "../config/types.ts"
import { ignoreOf } from "../scan/ignore.ts"
import { scanDocuments } from "../scan/documents.ts"
import { scanLayouts } from "../scan/layouts.ts"
import { checkRouteTable, scanPages, scanRootNotFound, ScanError } from "../scan/pages.ts"
import { markdownName, scanComponents, type ComponentEntry } from "../scan/components.ts"
import { scanParams } from "../scan/params.ts"
import { scanPlugins } from "../scan/plugins.ts"
import { scanTools } from "../scan/tools.ts"
import type { ServerRouteRecord } from "../scan/server.ts"
import type { AppPlugin, DocumentFile, Layout, ParamMatcherEntry, RouteRecord, ToolEntry } from "../scan/types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { slashPath } from "../shared/slash-path.ts"

export interface Sources {
  routes: RouteRecord[]
  layouts: Layout[]
  plugins: AppPlugin[]
  tools: ToolEntry[]
  serverRoutes: ServerRouteRecord[]
}

/** The folders of the app and its layers, as far as the rule for server-only files reads them. */
export type SourceRoots = Pick<ResolvedConfig, "rootDir" | "srcDir" | "serverDir"> & {
  layers: Array<Pick<Layer, "rootDir" | "srcDir" | "serverDir">>
}

/** The app's and every layer's dirs, highest priority first. */
export function sourceDirs(
  options: Pick<SourceRoots, "srcDir" | "serverDir" | "layers">,
): Array<{ srcDir: string; serverDir: string }> {
  return [{ srcDir: options.srcDir, serverDir: options.serverDir }, ...options.layers]
}

/** Concatenates per-layer lists, dropping an entry whose key a higher-priority list already has. */
function byPriority<T>(lists: T[][], key: (item: T) => string): T[] {
  const seen = new Set<string>()
  const result: T[] = []
  for (const list of lists) {
    const keys = list.map(key)
    list.forEach((item, index) => {
      if (!seen.has(keys[index]!)) result.push(item)
    })
    for (const k of keys) seen.add(k)
  }
  return result
}

/** The `public/` dirs of the app and every layer, highest priority first. */
export const publicDirs = (options: ResolvedConfig): string[] => [
  options.publicDir,
  ...options.layers.map((layer) => layer.publicDir),
]

/** The file `name` of the first `public/` that has it, the app's before a layer's. */
export const findPublicFile = (options: ResolvedConfig, name: string): string | undefined =>
  publicDirs(options)
    .map((dir) => join(dir, name))
    .find((file) => existsSync(file))

/** The first of the app's and the layers' `srcDir` that holds a file `<name><ext>`, highest priority first. */
export async function findLayered(
  options: ResolvedConfig,
  name: string,
  extensions: string[],
): Promise<string | undefined> {
  for (const { srcDir } of sourceDirs(options)) {
    for (const extension of extensions) {
      const file = join(srcDir, `${name}${extension}`)
      if (await Bun.file(file).exists()) return file
    }
  }
  return undefined
}

/** `app/app.<ext>` of the highest-priority directory that has one. */
export const scanLayeredAppRoot = (options: ResolvedConfig, extensions: string[]): Promise<string | undefined> =>
  findLayered(options, "app", extensions)

export const REMOVED_APP_CONFIG_FILES = ["app.config.ts", "app.config.js", "app.config.mjs"]

/** The app config is `runtimeConfig.public`, so an `app/app.config.<ext>` of the app or a layer fails the scan. */
export async function checkRemovedAppConfig(options: ResolvedConfig): Promise<void> {
  for (const { srcDir } of sourceDirs(options))
    for (const name of REMOVED_APP_CONFIG_FILES) {
      const file = join(srcDir, name)
      if (await Bun.file(file).exists())
        throw new ScanError("HAMUR_E1245", diagnostic("HAMUR_E1245", {}), {
          at: slashPath(relative(options.rootDir, file)),
        })
    }
}

const MIDDLEWARE_GLOBAL = /\.global(?:\.(?:client|server))?\.[cm]?[jt]s$/
const MIDDLEWARE_SIDE = /\.(client|server)\.[cm]?[jt]s$/
const MIDDLEWARE_ORDER = /^\d+\./

/**
 * A route middleware is a function the page imports, so a file name in `dir.middleware` of the app or a layer that
 * still says global, a side or an order fails the scan rather than leave the middleware unrun.
 */
export async function checkRemovedMiddlewareNames(options: ResolvedConfig): Promise<void> {
  const ignore = ignoreOf(options)
  for (const { srcDir } of sourceDirs(options)) {
    const dir = resolve(srcDir, options.dir.middleware)
    const names = await readdir(dir).catch((error: NodeJS.ErrnoException) => {
      if (error.code === "ENOENT" || error.code === "ENOTDIR") return [] as string[]
      throw error
    })
    for (const name of names.sort()) {
      const file = join(dir, name)
      if (name.startsWith(ignore.prefix) || ignore.ignored(file)) continue
      const side = MIDDLEWARE_SIDE.exec(name)?.[1]
      const meta = slashPath(relative(options.rootDir, resolve(srcDir, options.dir.pages[0]!, "_meta.ts")))
      const text = MIDDLEWARE_GLOBAL.test(name)
        ? diagnostic("HAMUR_E1246", {
            what: "file name",
            change: "makes a route middleware global",
            fix: `import it in ${meta}, whose middleware runs on every route`,
          })
        : side === "client"
          ? diagnostic("HAMUR_E1246", {
              what: "file name",
              change: "limits a route middleware to the browser",
              fix: "drop .client and start the middleware with if (import.meta.server) return",
            })
          : side === "server"
            ? diagnostic("HAMUR_E1246", {
                what: "file name",
                change:
                  "limits a route middleware to the server, and a route middleware runs in the browser on client navigations",
                fix: "drop .server and check the request in server middleware (server/index.ts) or in the handler",
              })
            : MIDDLEWARE_ORDER.test(name)
              ? diagnostic("HAMUR_E1246", {
                  what: "number prefix",
                  change: "orders route middleware",
                  fix: "drop it and write the middleware in meta.middleware in the order it runs",
                })
              : undefined
      if (text) throw new ScanError("HAMUR_E1246", text, { at: slashPath(relative(options.rootDir, file)) })
    }
  }
}

const paramsDirs = (options: ResolvedConfig) => sourceDirs(options).map(({ srcDir }) => join(srcDir, "params"))

/** The `dir.pages` folders of one source dir, in the order the config lists them. */
export const pagesDirs = (options: ResolvedConfig, srcDir: string): string[] =>
  options.dir.pages.map((dir) => resolve(srcDir, dir))

/** The welcome page: the route table has no page and there is no `app/app.<ext>`. */
export const hasNoPages = (hamur: { routes: RouteRecord[]; appRoot?: string }): boolean =>
  hamur.routes.length === 0 && hamur.appRoot === undefined

/** The first pages folder of the app, relative to `rootDir`, as the "No pages" warning names it. */
export const pagesLabel = (options: ResolvedConfig): string =>
  relative(options.rootDir, resolve(options.srcDir, options.dir.pages[0]!)).split(sep).join("/")

export async function scanLayeredPages(options: ResolvedConfig, extensions: string[]): Promise<RouteRecord[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(async ({ srcDir }) => {
      const dirs = await Promise.all(
        pagesDirs(options, srcDir).map((pagesDir) =>
          scanPages({
            pagesDir,
            extensions,
            rootDir: options.rootDir,
            paramsDirs: paramsDirs(options),
            ignore: ignoreOf(options),
            markdown: true,
          }),
        ),
      )
      const routes = dirs.flat()
      if (dirs.length > 1) checkRouteTable(routes)
      return routes
    }),
  )
  return byPriority(
    lists,
    (route) =>
      `${route.path}${route.matchers ? `\0${JSON.stringify(route.matchers)}` : ""}${route.pathless ? `\0${route.name}` : ""}`,
  )
}

/** The `app/params/<name>.ts` matchers of the app and its layers, the highest layer's file for a name two have. */
export async function scanLayeredParams(options: ResolvedConfig): Promise<ParamMatcherEntry[]> {
  return scanParams({ paramsDirs: paramsDirs(options), rootDir: options.rootDir })
}

/** The `pages/_not-found.<ext>` of the app, else of the first layer that has one. */
export async function scanLayeredRootNotFound(
  options: ResolvedConfig,
  extensions: string[],
): Promise<string | undefined> {
  for (const { srcDir } of sourceDirs(options)) {
    for (const pagesDir of pagesDirs(options, srcDir)) {
      const file = await scanRootNotFound({ pagesDir, extensions })
      if (file) return file
    }
  }
  return undefined
}

export async function scanLayeredLayouts(options: ResolvedConfig, extensions: string[]): Promise<Layout[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(({ srcDir }) =>
      scanLayouts({
        layoutsDir: resolve(srcDir, options.dir.layouts),
        extensions,
        rootDir: options.rootDir,
        ignore: ignoreOf(options),
      }),
    ),
  )
  return byPriority(lists, (layout) => layout.name)
}

/** The name of a `Prose<Tag>` file, which renders a Markdown element and is no component a document names. */
export const PROSE_FILE = /^Prose([A-Z][A-Za-z\d]*)$/
/** The schema beside a component, which `fromComponent` of `@hamur/content` reads. */
const PROPS_FILE = /\.props\.[^./\\]+$/

/** The `app/components/content/<PascalName>.<ext>` of the app and its layers but the `<Name>.props.<ext>` files, the highest layer's file for a name two have. */
export async function scanLayeredMarkdownComponents(
  options: ResolvedConfig,
  extensions: string[],
): Promise<ComponentEntry[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(({ srcDir }) =>
      scanComponents({ componentsDir: join(srcDir, "components", "content"), extensions, ignore: ignoreOf(options) }),
    ),
  )
  return byPriority(
    lists.map((list) => list.filter(({ file }) => !PROPS_FILE.test(file))),
    (entry) => entry.name,
  )
}

/** The components a document names, by their Markdown names. */
export async function scanDocumentComponents(options: ResolvedConfig, extensions: string[]): Promise<ComponentEntry[]> {
  const entries = await scanLayeredMarkdownComponents(options, extensions)
  return entries
    .filter(({ name }) => !PROSE_FILE.test(name))
    .map(({ name, file }) => ({ name: markdownName(name), file }))
}

/** The `app/documents/*.html` of the app and its layers, the highest layer's file for a name two have. */
export async function scanLayeredDocuments(options: ResolvedConfig): Promise<DocumentFile[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(({ srcDir }) =>
      scanDocuments({ documentsDir: join(srcDir, "documents"), rootDir: options.rootDir }),
    ),
  )
  return byPriority(lists, (document) => document.name)
}

export async function scanLayeredPlugins(options: ResolvedConfig): Promise<AppPlugin[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(({ srcDir }) =>
      scanPlugins({ pluginsDir: join(srcDir, "plugins"), ignore: ignoreOf(options), rootDir: options.rootDir }),
    ),
  )
  return byPriority(lists, (plugin) => basename(plugin.src))
}

export async function scanLayeredTools(options: ResolvedConfig): Promise<ToolEntry[]> {
  const lists = await Promise.all(
    sourceDirs(options).map(({ srcDir }) => scanTools({ toolsDir: join(srcDir, "tools"), ignore: ignoreOf(options) })),
  )
  return byPriority(lists, (tool) => tool.name)
}
