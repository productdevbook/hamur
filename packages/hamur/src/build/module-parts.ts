import { join, dirname, isAbsolute, relative, sep, basename } from "node:path"
import type { HamurContext } from "./context.ts"
import { writeGenerated } from "./server-only-pages.ts"
import { highlightThemeCss } from "../markdown/highlight/themes.ts"
import { readFileSync, existsSync } from "node:fs"
import pkg from "../../package.json" with { type: "json" }
import type { RouteRecord } from "../scan/types.ts"
import { iconLinks } from "./icons.ts"
import { headWithManifest } from "../shared/manifest.ts"
import { doorFiles } from "./functions.ts"
import { registersServiceWorker, unregistersServiceWorker } from "./service-worker.ts"
import { findLayered } from "./layers.ts"
import { pluginsFor } from "../scan/plugins.ts"
import { serverIslandsImport } from "./islands.ts"

const q = JSON.stringify

export const RUNTIME = join(import.meta.dir, "../runtime")

/** One import per file of `hamur.options.css`, in order; the production build reaches them through `#hamur/app-modules`, `hamur dev` through the client entry (`devGlobalImports`). */
export function globalCssImports(hamur: HamurContext): string[] {
  return [...hamur.options.css, ...highlightCss(hamur)].map((file) => `import ${q(file)};`)
}

/** The theme CSS of `markdown.highlight.theme`, written under the build directory whenever the config sets a theme. */
function highlightCss(hamur: HamurContext): string[] {
  const setting = hamur.options.markdown.highlight
  if (!setting || !setting.theme) return []
  return [writeGenerated(join(hamur.options.buildDir, "markdown", "highlight.css"), highlightThemeCss(setting.theme))]
}

const namedPackages = new Map<string, { dir: string; name: string } | null>()

/** The package of the nearest `package.json` with a `name` at or above `dir`. */
function namedPackage(dir: string): { dir: string; name: string } | null {
  const known = namedPackages.get(dir)
  if (known !== undefined) return known
  let found: { dir: string; name: string } | null = null
  try {
    const { name } = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: unknown }
    if (typeof name === "string" && name !== "") found = { dir, name }
  } catch {}
  if (!found && dirname(dir) !== dir) found = namedPackage(dirname(dir))
  namedPackages.set(dir, found)
  return found
}

/**
 * A file as build output and its messages name it, never by the build machine's absolute path: relative to the root, or, below
 * `node_modules` or outside the root (a linked or installed package), as `<package name>/<path inside the package>`.
 */
export function shownFile(rootDir: string, file: string): string {
  if (!isAbsolute(file)) return file
  const path = relative(rootDir, file)
  const inside = !path.startsWith("..") && !isAbsolute(path)
  if (inside && !path.split(sep).includes("node_modules")) return path.split(sep).join("/")
  const owner = namedPackage(dirname(file))
  if (owner) return `${owner.name}/${relative(owner.dir, file).split(sep).join("/")}`
  return isAbsolute(path) ? basename(file) : path.split(sep).join("/")
}

export const TASK = join(import.meta.dir, "../server/task.ts")

export const PRERENDER = join(import.meta.dir, "../shared/prerender.ts")

export function resourceInfo(rootDir: string): { name?: string; version?: string; sdkVersion: string } {
  let app: { name?: unknown; version?: unknown } = {}
  try {
    app = JSON.parse(readFileSync(join(rootDir, "package.json"), "utf8"))
  } catch {}
  return {
    ...(typeof app.name === "string" ? { name: app.name } : {}),
    ...(typeof app.version === "string" ? { version: app.version } : {}),
    sdkVersion: pkg.version,
  }
}

export function flattenRoutes(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [route, ...flattenRoutes(route.children)])
}

/** `head: app.head`, with the icon links and the manifest link when `app.manifest` is an object. */
export function appHeadOption(hamur: HamurContext): string[] {
  const { options } = hamur
  const icons = iconLinks(hamur)
  if (!options.app.manifest && !icons.length) return ["head: app.head"]
  const head = { ...options.app.head, link: [...(options.app.head?.link ?? []), ...icons] }
  return [`head: ${q(options.app.manifest ? headWithManifest(head, options.app.baseURL) : head)}`]
}

/** Entry lines for `app/app.<ext>`; none without one, so such an app's entries stay as they were. */
export const appRootImport = (hamur: HamurContext): string[] =>
  hamur.appRoot ? [`import appRoot from "#hamur/app-root";`] : []

export const appRootOption = (hamur: HamurContext): string[] => (hamur.appRoot ? ["appRoot"] : [])

/** The client entry imports `#hamur/client-reports` only with `server.clientReports` on, so a build without it carries none of that code. */
export const reportsImport = (hamur: HamurContext): string[] =>
  hamur.options.server.clientReports ? [`import reports from "#hamur/client-reports";`] : []

/** A door exports at least one handler with the `mcp` key. */
export const servesMcp = (hamur: HamurContext): boolean =>
  hamur.options.experimental.mcp && doorFiles(hamur).some((found) => found.exports.some((entry) => entry.mcp))

export const usesWebmcp = (hamur: HamurContext): boolean =>
  hamur.options.experimental.webmcp && (hamur.tools.length > 0 || hamur.pageTools.length > 0)

/** The client entry imports `#hamur/webmcp` only with `experimental.webmcp` on and a tool found, so any other build carries none of it. */
export const webmcpImport = (hamur: HamurContext): string[] =>
  usesWebmcp(hamur) ? [`import webmcp from "#hamur/webmcp";`] : []

const SERVICE_WORKER_APP = join(import.meta.dir, "../app/service-worker.ts")

/** The client entry registers `<baseURL>sw.js` on `app:mounted` only when the app has a worker and `serviceWorker.register` is not `false`; under `generate: "unregister"` it unregisters instead. */
export const serviceWorkerImport = (hamur: HamurContext): string[] =>
  registersServiceWorker(hamur)
    ? [`import { registerServiceWorker } from ${q(SERVICE_WORKER_APP)};`]
    : unregistersServiceWorker(hamur)
      ? [`import { unregisterServiceWorker } from ${q(SERVICE_WORKER_APP)};`]
      : []

/** An object literal with one option per line, so a feature that adds an option to a generated call adds one line. */
export const objectLines = (fields: readonly string[], indent = ""): string =>
  `{\n${fields.map((field) => `${indent}  ${field},\n`).join("")}${indent}}`

export const errorPageFile = (hamur: HamurContext): Promise<string | undefined> =>
  findLayered(hamur.options, "error", hamur.adapter.extensions)

/** `app/redirect.<ext>`, the component of every redirect page the prerender writes. */
export function redirectPageFile(hamur: HamurContext): string | undefined {
  for (const extension of hamur.adapter.extensions) {
    const file = join(hamur.options.srcDir, `redirect${extension}`)
    if (existsSync(file)) return file
  }
  return undefined
}

/** `Adapter.resumes` in `hamur build`; `hamur dev` loads the route's modules on load. */
export const resumes = (hamur: HamurContext): boolean => hamur.adapter.resumes === true && !hamur.options.dev

/** A resumed build whose client has nothing to run on load: no client plugin and no reports, WebMCP, service worker or server island, outside the hash history. Its entry loads on the first link event. */
export const startsOnEvent = (hamur: HamurContext): boolean =>
  resumes(hamur) &&
  hamur.options.app.history !== "hash" &&
  pluginsFor(hamur.plugins, "client").length === 0 &&
  [reportsImport, webmcpImport, serviceWorkerImport, serverIslandsImport].every((lines) => lines(hamur).length === 0)
