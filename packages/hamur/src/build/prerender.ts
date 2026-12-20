import { readFileSync } from "node:fs"
import { copyFile, mkdir, rm, stat } from "node:fs/promises"
import { basename, dirname, extname, join, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
import { payloadFile } from "../app/data.ts"
import { matchersOf, setParamMatchers } from "../app/params.ts"
import { createRouteTable, hasIndexChild, type LazyRoute } from "../app/routes.ts"
import { buildLogger } from "../log/index.ts"
import { runtimeName, type Preset } from "../presets/index.ts"
import { locationHref, type RouteLocation } from "../app/location.ts"
import { createRouter, expandOptional } from "../router/index.ts"
import type { ServerRouteRecord } from "../scan/server.ts"
import type { RouteRecord } from "../scan/types.ts"
import { inputTextHash } from "../shared/function-hash.ts"
import { folderQuery, narrowSearch, payloadKey, queryFolder } from "../shared/payload-key.ts"
import { PRERENDER_INPUTS_HEADER } from "../shared/prerender.ts"
import { createRouteRules, isrSeconds, routeRuleKeys } from "../shared/route-rules.ts"
import { sameShape } from "../server/routes.ts"
import { redirectEntries } from "../config/redirects.ts"
import { KEEP_PAYLOAD_TYPES, parse, stringify } from "../shared/serialize.ts"
import { deferredIds } from "../shared/deferred.ts"
import { locationValue, stripBase } from "../shared/url.ts"
import { DEFAULT_APP_ID, payloadId } from "../shared/app-id.ts"
import { wasSet } from "../config/explicit.ts"
import {
  AUTO_SERIALIZATION_LIMIT,
  DEFAULT_ROOT,
  entryScriptOpen,
  rootOpen,
  type RootElement,
} from "../runtime/document.ts"
import { ConfigError } from "../config/errors.ts"
import type { EnvError } from "../runtime/env.ts"
import { show } from "../config/checks.ts"
import type { HamurContext, Manifest } from "./context.ts"
import { PRERENDER_GLOBAL } from "./env.ts"
import { entryParents, paramsOf, type EntryParams, type ParamInfo } from "./entries.ts"
import { fixedParamsOf } from "./fixed-params.ts"
import { isListed, type FixedParamsTable } from "../shared/fixed-params.ts"
import { doorFiles } from "./functions.ts"
import { pagesDirs, sourceDirs } from "./layers.ts"
import { serverOutDir } from "./server.ts"
import { SERVICE_WORKER_FILE } from "./service-worker.ts"
import { VERSION_FILE } from "./version-file.ts"
import { redirectPageFile } from "./module-parts.ts"
import { MANIFEST_FILE } from "../shared/manifest.ts"
import { pinManifest, startOrigin } from "../runtime/public-path.ts"
import { chunkClosure } from "../runtime/chunk-closure.ts"
import { routeRoots } from "../runtime/handler/assets.ts"
import { scrollRestoreScript, scrollRestoreText } from "../runtime/scroll-restore.ts"
import { shellKey, type ShellTable } from "../shared/shells.ts"
import { ISR_STORED_PRESETS, isrSeedDir } from "../presets/isr-seeds.ts"
import { hasHook } from "../hooks/index.ts"
import { hasPublicFile } from "../kit/assets.ts"
import { kitState } from "../kit/context.ts"
import {
  bundleHash,
  prerenderCacheDir,
  readPrerenderIndex,
  storedFile,
  writePrerenderCache,
  type PrerenderIndex,
  type StoredPage,
} from "./prerender-cache.ts"
import { mapStack } from "./stack.ts"
import { holdsNothing, listsEveryPayload, payloadOpen, readsPayloadFiles, writePayloadParts } from "./payload-files.ts"
import {
  answerText,
  inProcessServer,
  PrerenderWorkerExit,
  workerPool,
  type PrerenderAnswer,
  type PrerenderAsk,
  type PrerenderServer,
} from "./prerender-server.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { HAMUR_E2004 } from "../shared/diagnostics/server/HAMUR_E2004.ts"

export const ORIGIN = "http://localhost"
const HREF = /<a\b[^>]*?\shref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi
const ENTITIES: Record<string, string> = { "&amp;": "&", "&quot;": '"', "&#39;": "'", "&lt;": "<", "&gt;": ">" }
const REDIRECT_STATUS = new Set([301, 302, 303, 307, 308])

/** What `prerender:page` gets for one file the prerender writes. */
export interface PrerenderPage {
  /** Below `app.baseURL`, as requested. */
  path: string
  status: number
  headers: Headers
  /** The text of a text, JSON, XML or JavaScript answer, the bytes of any other. Assign to change what is written. */
  body: string | Uint8Array
  /** The same-origin `<a href>` paths the crawl read from this page, `[]` for an answer that is not HTML. */
  readonly links: readonly string[]
  /** Queues paths as a crawled link: the same de-duplication, and `prerender.ignore` applies. */
  prerenderRoutes(...paths: string[]): void
}

/** One file the prerender wrote, as `prerender:done` lists it. */
export interface PrerenderedPage {
  path: string
  status: number
  /** Relative to `.output/public/`. */
  file: string
}

/** A body that is a file on disk already. */
interface StoredBody {
  file: string
}

/** Gives `page` the bytes of `file` as its `body`, read when a hook asks for them; answers what is to be written. */
function storedBody(page: PrerenderPage, file: string): () => string | Uint8Array | StoredBody {
  let body: string | Uint8Array | undefined
  Object.defineProperty(page, "body", {
    configurable: true,
    enumerable: true,
    get: () => (body ??= new Uint8Array(readFileSync(file))),
    set: (next: string | Uint8Array) => {
      body = next
    },
  })
  return () => body ?? { file }
}

/** What `prerender:done` gets besides the pages, for a module that checks links. */
export interface PrerenderRun {
  /** The `--check-links` pass: `prerender:page` ran, nothing was written. */
  checkOnly: boolean
  /** A `--check-links` pass follows this build, so a module that reports links waits for it. */
  checkNext: boolean
  /** Crawled app paths the server answered with 400 or more, with the page that linked to each. */
  failed: ReadonlyArray<{ path: string; status: number; from?: string }>
  /**
   * Whether something answers an app path: a page route (not with `pages: false`), a GET server route (with `pages: false`, not on a
   * static preset, whose output has no server), a `redirect`, `rewrite` or `proxy` route rule, or a public file: of `public/`, of a
   * module, or written by the build.
   */
  exists(path: string, options?: { pages?: boolean }): Promise<boolean>
  /** A hook that reported the links of the run sets this, and the core prints no link output of its own. */
  linksReported: boolean
}

export interface PrerenderResult {
  /** App paths written, in the order they finished. */
  routes: string[]
  /** The files of those paths, by path. */
  pages: PrerenderedPage[]
  /** Route patterns with params that no written path matched. */
  skipped: string[]
  /** App paths rendered under an `isr` rule on a server preset, which are seeds or function renders instead of public files. */
  isr: string[]
  /** App paths the prerender wrote a payload file for. */
  payloads: string[]
  /** The payload keys of `payloads` whose file holds nothing the client reads and whose page renders no route with a loader. */
  empty: string[]
  /** Where `_payloads.json` names every page a navigation looks up (`listsEveryPayload`): each page without a `load` whose payload file holds something, or that answered with a redirect. */
  lookups: string[]
  failed: PrerenderRun["failed"]
  exists: PrerenderRun["exists"]
}

function flatten(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [route, ...flatten(route.children)])
}

export function lazyRoutes(routes: RouteRecord[]): LazyRoute[] {
  return routes.map((route) => ({
    name: route.name,
    path: route.path,
    component: async () => ({}),
    ...(route.hasLoader ? { hasLoader: true } : {}),
    ...(route.pathless ? { pathless: true as const } : {}),
    ...(route.matchers ? { matchers: route.matchers } : {}),
    ...(route.aliases ? { aliases: route.aliases } : {}),
    children: lazyRoutes(route.children),
  }))
}

export const isDynamic = (path: string) => /[:*]/.test(path)
/** A page pattern is dynamic when it holds a param outside its `\` escapes. */
export const isDynamicPage = (path: string) => isDynamic(path.replace(/\\[\s\S]/g, ""))
/** The URL path a static page pattern serves: its `\` escapes removed. */
export const pageUrl = (path: string) => path.replace(/\\([\s\S])/g, "$1")
const trimSlash = (path: string) => path.replace(/(.)\/+$/, "$1")
const isFile = (file: string) =>
  stat(file).then(
    (info) => info.isFile(),
    () => false,
  )
const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))
const isOk = (answer: PrerenderAnswer) => answer.status >= 200 && answer.status <= 299

/** `<a href>` values of a page, by attribute scan; entities in the value are decoded. */
export function pageLinks(html: string): string[] {
  return [...html.matchAll(HREF)].map((match) =>
    (match[1] ?? match[2] ?? match[3] ?? "").replace(/&(?:amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity]!),
  )
}

const TAG = /<([a-zA-Z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
const INERT = /<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi

/** The `action` of each `<form>` of a page and the `formaction` of each other element, by attribute scan; entities decoded. */
export function formActions(html: string): string[] {
  const actions: string[] = []
  for (const [, tag, attributes] of html.replace(INERT, "").matchAll(TAG)) {
    const own = tag!.toLowerCase() === "form" ? "action" : "formaction"
    for (const [, name, quoted, single, bare] of attributes!.matchAll(ATTRIBUTE))
      if (name!.toLowerCase() === own)
        actions.push(
          (quoted ?? single ?? bare ?? "").replace(/&(?:amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity]!),
        )
  }
  return actions
}

/** The values of the `id` attributes of a page and the `name` of its `<a>` elements; entities decoded. */
export function pageIds(html: string): Set<string> {
  const ids = new Set<string>()
  for (const [, tag, attributes] of html.replace(INERT, "").matchAll(TAG)) {
    for (const [, name, quoted, single, bare] of attributes!.matchAll(ATTRIBUTE)) {
      const key = name!.toLowerCase()
      if (key !== "id" && !(key === "name" && tag!.toLowerCase() === "a")) continue
      ids.add((quoted ?? single ?? bare ?? "").replace(/&(?:amp|quot|#39|lt|gt);/g, (entity) => ENTITIES[entity]!))
    }
  }
  return ids
}

/** The fragment of a link, percent-decoded, when it names an element: empty, `top` and a text directive name none. */
export function linkFragment(href: string, from: string): string | undefined {
  let hash: string
  try {
    hash = new URL(href, from).hash.slice(1)
  } catch {
    return undefined
  }
  try {
    hash = decodeURIComponent(hash)
  } catch {}
  return hash === "" || hash === "top" || hash.startsWith(":~:") ? undefined : hash
}

/** An app path (below `baseURL`, no query or hash) for a same-origin link, else `undefined`; a link on the public `origin` is same-origin too. One below `buildAssetsDir` is no page, unless that is `false`. */
export function linkPath(
  href: string,
  from: string,
  baseURL: string,
  buildAssetsDir: string | false = "/_hamur/",
  origin?: string,
): string | undefined {
  let url: URL
  try {
    url = new URL(href, from)
  } catch {
    return undefined
  }
  if (url.origin !== ORIGIN && url.origin !== origin) return undefined
  const path = stripBase(url.pathname, baseURL)
  if (path === undefined) return undefined
  return buildAssetsDir !== false && path.startsWith(assetsPath(buildAssetsDir)) ? undefined : path
}

const assetsPath = (buildAssetsDir: string): string => `/${buildAssetsDir.replace(/^\/+|\/+$/g, "")}/`

/** The request form of an app path: percent-encoded, so a seed written as `/blog/çalı` and a link `/blog/%C3%A7al%C4%B1` are one page. */
function canonical(path: string): string {
  return new URL(`${ORIGIN}${path}`).pathname
}

/** The file name a static host looks up for a request path: segments decoded, unless decoding would add a separator or a dot segment. */
function fileName(path: string): string {
  return path
    .split("/")
    .map((segment) => {
      try {
        const decoded = decodeURIComponent(segment)
        return /[/\\\0]/.test(decoded) || decoded === "." || decoded === ".." ? segment : decoded
      } catch {
        return segment
      }
    })
    .join("/")
}

function htmlFile(path: string): string {
  if (extname(path)) return path
  return `${path.replace(/\/+$/, "")}/index.html`
}

/** Headers a seed does not keep: each answer has its own, or the response writer sets them. */
const SEED_DROPPED = [
  "set-cookie",
  "content-length",
  "content-encoding",
  "transfer-encoding",
  "connection",
  "date",
  "server-timing",
]

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!)

/** The HTML file written for a 3xx answer; a host that reads `_redirects` answers with a real redirect before it. */
export function redirectPage(target: string): string {
  const to = escapeHtml(locationValue(target))
  return `<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0; url=${to}"><link rel="canonical" href="${to}"><title>Redirecting</title></head><body>Redirecting to <a href="${to}">${to}</a></body></html>`
}

const decodeEntities = (text: string) =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|amp|quot|lt|gt);/gi, (entity, hex?: string, decimal?: string) =>
    (hex ?? decimal)
      ? String.fromCodePoint(Number.parseInt((hex ?? decimal)!, hex ? 16 : 10))
      : ENTITIES[entity.toLowerCase()]!,
  )

/** Whether `html` has a `<meta http-equiv="refresh">` whose `content` sends to `to`. */
export function refreshesTo(html: string, to: string): boolean {
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    if (!/\bhttp-equiv\s*=\s*["']?refresh\b/i.test(tag)) continue
    const content = /\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i.exec(tag)
    const url = /\burl\s*=\s*['"]?([^'"]*)/i.exec(decodeEntities(content?.[1] ?? content?.[2] ?? content?.[3] ?? ""))
    if (url && url[1]!.trim() === to) return true
  }
  return false
}

/** The statuses `prerender.errorPages` names, ascending; `true` is `[404]`, `false` none; a status outside 400-599 is left out with a warning. */
export function errorPageStatuses(value: boolean | number[], warn: (message: string) => void): number[] {
  if (value === false) return []
  if (value === true) return [404]
  const statuses = new Set<number>()
  for (const status of new Set(value)) {
    if (status >= 400 && status <= 599) statuses.add(status)
    else warn(`prerender.errorPages: ${status} is not an error status; it is left out`)
  }
  return [...statuses].sort((a, b) => a - b)
}

type IgnoreList = HamurContext["options"]["prerender"]["ignore"]

export function ignoredBy(ignore: IgnoreList, path: string): boolean {
  let decoded = path
  try {
    decoded = decodeURI(path)
  } catch {}
  return [path, decoded].some((form) =>
    ignore.some((entry) => {
      if (typeof entry === "function") return entry(form)
      if (entry instanceof RegExp) {
        entry.lastIndex = 0
        return entry.test(form)
      }
      const base = entry.replace(/\/+$/, "")
      return form === base || form.startsWith(`${base}/`)
    }),
  )
}

const isCatchAll = (route: RouteRecord) => route.path.includes("**")

/** `prerender.staticPages`: the paths of pages without params that neither they nor a route above them load data for. */
function loaderFreePaths(routes: RouteRecord[], inherited = false): string[] {
  return routes.flatMap((route) => {
    const loads = inherited || route.hasLoader === true
    return [
      ...(route.pathless || loads || isDynamicPage(route.path) ? [] : [pageUrl(route.path)]),
      ...loaderFreePaths(route.children, loads),
    ]
  })
}

/** The path a rule lookup uses for a route pattern: every segment with a param becomes one that only a `*`, `:name` or `**` key can match. */
export const probeOf = (path: string) =>
  path
    .split("/")
    .map((segment) => (isDynamic(segment.replace(/\\[\s\S]/g, "")) ? "~param" : segment))
    .join("/")

/** The page route behind a path, as a route table makes it: a parent that has an index child of its own path is not one. */
export function leaves(routes: RouteRecord[]): RouteRecord[] {
  return routes.flatMap((route) => [
    ...(route.pathless || hasIndexChild(route) ? [] : [route]),
    ...leaves(route.children),
  ])
}

/** For each path a list entry asks for, the page routes that could yield it when two or more can; the first is the one the router picks. */
function prerenderConflicts(hamur: HamurContext, entries: Iterable<string>): { path: string; files: string[] }[] {
  const { options } = hamur
  const pageDirs = sourceDirs(options).flatMap(({ srcDir }) => pagesDirs(options, srcDir))
  const label = (route: RouteRecord) => {
    const dir = pageDirs.find((candidate) => route.file.startsWith(`${candidate}${sep}`))
    return (dir ? relative(dir, route.file) : relative(options.rootDir, route.file)).split(sep).join("/")
  }
  const candidates = leaves(hamur.routes)
    .filter((route) => !isCatchAll(route))
    .map((route) => {
      const router = createRouter<true>()
      for (const path of expandOptional(route.path)) router.insert(path, true, { matchers: matchersOf(route.matchers) })
      return { route, router }
    })
  const table = createRouteTable(lazyRoutes(hamur.routes))
  const found = new Map<string, string[]>()
  for (const entry of entries) {
    const path = trimSlash(entry)
    if (found.has(path)) continue
    const winner = table.match(path)?.chain.at(-1)?.name
    const matching = candidates.filter(({ router }) => {
      try {
        return router.match(path) !== undefined
      } catch {
        return false
      }
    })
    if (matching.length < 2 || !matching.some(({ route }) => route.name === winner)) continue
    const ranked = [
      ...matching.filter(({ route }) => route.name === winner),
      ...matching.filter(({ route }) => route.name !== winner).sort((a, b) => a.route.file.localeCompare(b.route.file)),
    ]
    found.set(
      path,
      ranked.map(({ route }) => label(route)),
    )
  }
  return [...found].map(([path, files]) => ({ path, files }))
}

/** `name` below `dir`, or `undefined` when it would leave it. */
function inside(dir: string, name: string): string | undefined {
  const target = resolve(dir, name)
  return target.startsWith(`${resolve(dir)}${sep}`) ? target : undefined
}

interface PagePayload {
  route?: string
  data?: Record<string, unknown>
  deps?: Record<string, string[]>
  urlReads?: Record<string, unknown>
  state?: Record<string, unknown>
  modules?: Record<string, unknown>
  config?: unknown
  serverRendered?: boolean
  buildId?: string
  deploymentId?: string
  omitted?: string[]
  status?: number
  documentComponents?: string[]
}

function payloadText(html: string, appId: string): string | undefined {
  const open = payloadOpen(appId)
  const start = html.indexOf(open)
  if (start === -1) return undefined
  const end = html.indexOf("</script>", start + open.length)
  return end === -1 ? undefined : html.slice(start + open.length, end)
}

/** Whether `html` loads the client entry of the app or of its islands, which a page that ships scripts does beside its payload; a page's own module scripts are not it. */
function loadsEntry(html: string, manifest: HamurContext["manifest"]): boolean {
  return [manifest.entry, manifest.islands?.runtime].some((entry) => entry && html.includes(entryScriptOpen(entry)))
}

/** The routes a page's inline payload lists in `omitted`. */
function omittedRoutes(html: string, appId: string): string[] {
  const text = payloadText(html, appId)
  if (text === undefined) return []
  const { omitted } = parse(text, undefined, KEEP_PAYLOAD_TYPES, new Map()) as PagePayload
  return omitted ?? []
}

/** The prerender starts the built server in this process, so `app/env.ts` is validated with the build's env. */
function envFailure(error: unknown): never {
  if (error instanceof Error && error.name === "EnvError")
    throw new ConfigError(HAMUR_E2004, {
      intro: "Prerendering runs the server with the build's environment.\n",
      lines: (error as EnvError).lines,
    })
  throw error
}

/** The fallback document, which a static host answers an address without a file of its own with. */
export const FALLBACK_FILE = "200.html"

/** The SPA shell for `200.html`: a rendered document with an empty root and a config-only payload. */
export function shellDocument(
  html: string,
  rootId: string,
  root: RootElement = DEFAULT_ROOT,
  loader?: { html: string; location: "body" | "within" },
  appId = DEFAULT_APP_ID,
): string | undefined {
  const open = rootOpen(rootId, root)
  const payloadTag = payloadOpen(appId)
  const close = `</${root.tag}>`
  const start = html.indexOf(open)
  if (start === -1) return undefined
  const restore = scrollRestoreScript(scrollRestoreText(rootId, appId))
  const joins = [
    `${close}${restore}${payloadTag}`,
    `${close}${payloadTag}`,
    ...(loader ? [`${close}${loader.html}${restore}${payloadTag}`, `${close}${loader.html}${payloadTag}`] : []),
  ]
  const found = joins.map((text) => ({ text, at: html.indexOf(text, start) })).find(({ at }) => at !== -1)
  if (!found) return undefined
  const payloadStart = found.at + found.text.length
  const payloadEnd = html.indexOf("</script>", payloadStart)
  const payload = parse(html.slice(payloadStart, payloadEnd)) as PagePayload
  const shell = {
    data: {},
    state: {},
    config: payload.config ?? { public: {} },
    serverRendered: false,
    ...(payload.buildId === undefined ? {} : { buildId: payload.buildId }),
    ...(payload.deploymentId === undefined ? {} : { deploymentId: payload.deploymentId }),
  }
  return `${html.slice(0, start + open.length)}${loader?.location === "within" ? loader.html : ""}${close}${loader?.location === "body" ? loader.html : ""}${payloadTag}${stringify(shell, "payload")}${html.slice(payloadEnd)}`
}

/** A GET route without params whose handler is `feed(…)` of `hamur/server`. */
function isFeedRoute({ path, method, fn }: ServerRouteRecord): boolean {
  return (
    (method === undefined || method === "GET") &&
    !isDynamic(path) &&
    fn.handlerImport?.from === "hamur/server" &&
    fn.handlerImport.name === "feed"
  )
}

/**
 * `html` without the `modulepreload` of each build script that only some pages load: what stays is the entry and what every page
 * starts with, the app modules, the plugins and the app root. The fallback document is cut from one page and answers every address.
 */
export function withoutPagePreloads(html: string, built: Manifest): string {
  const manifest = built.deploymentId ? pinManifest(built, built.deploymentId) : built
  const shared = new Set(chunkClosure(manifest, routeRoots(manifest, []).roots))
  const scripts = [
    ...(manifest.chunks?.urls ?? []),
    ...Object.values(manifest.pageScripts ?? {}).flatMap((found) => found.flatMap(({ url }) => url ?? [])),
  ]
  const own = new Set(scripts.filter((url) => !shared.has(url)).map(escapeHtml))
  return html.replace(/<link rel="modulepreload" href="([^"]*)"[^>]*>/g, (tag, href: string) =>
    own.has(href) ? "" : tag,
  )
}

const describe = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value)

/** An `entries` item after reading, with the `cacheKey` of the `{ params, cacheKey }` form and the query its `searchKeys` keys name. */
interface Entry {
  params: EntryParams
  cacheKey?: string
  query?: string
}

/** The longest name of a page's query folder, `<path>/_search/<name>/`. */
const QUERY_FOLDER_MAX = 200

/** The records from the root down to `target`, the ones a navigation to its path matches. */
function chainOf(routes: RouteRecord[], target: RouteRecord): RouteRecord[] | undefined {
  for (const route of routes) {
    if (route === target) return [route]
    const below = chainOf(route.children, target)
    if (below) return [route, ...below]
  }
  return undefined
}

/** The paths of every page route's `entries`, asked of the built server in process; a nested child is asked once per parent set. */
async function entrySeeds(
  hamur: HamurContext,
  records: RouteRecord[],
  server: PrerenderServer,
): Promise<{
  seeds: string[]
  fixed: FixedParamsTable
  keys: Map<string, string>
  queries: Map<string, Set<string>>
}> {
  const { options } = hamur
  const log = buildLogger("hamur")
  const parents = entryParents(hamur.routes, undefined)
  const shownFile = (file: string) => relative(options.rootDir, file).split(sep).join("/")
  const shown = (route: RouteRecord) => shownFile(route.loader!)
  const resolved = new Map<RouteRecord, Entry[]>()

  async function ask(route: RouteRecord, parent: EntryParams | undefined, own: ParamInfo[]): Promise<Entry[]> {
    const answer = parse(
      answerText(
        await server.ask({
          path: "/",
          accept: "application/json",
          anyStatus: true,
          entries: { route: route.name, ...(parent ? { parent } : {}) },
        }),
      ),
    ) as { entries?: unknown; threw?: string }
    if (answer.threw !== undefined)
      throw new DiagnosticError("HAMUR_E1397", diagnostic("HAMUR_E1397", { route: shown(route), threw: answer.threw }))
    const given = answer.entries
    if (!Array.isArray(given))
      throw new DiagnosticError("HAMUR_E1398", diagnostic("HAMUR_E1398", { route: shown(route), got: describe(given) }))
    const matchers = matchersOf(route.matchers) ?? {}
    return given.map((entry: unknown): Entry => {
      if (typeof entry !== "object" || entry === null || Array.isArray(entry))
        throw new DiagnosticError(
          "HAMUR_E1398",
          diagnostic("HAMUR_E1398", { route: shown(route), got: `${describe(entry)} in the array` }),
        )
      const { params } = entry as { params?: unknown }
      const wrapped = typeof params === "object" && params !== null && !Array.isArray(params)
      let cacheKey: string | undefined
      if (wrapped) {
        for (const name of Object.keys(entry))
          if (name !== "params" && name !== "cacheKey")
            throw new DiagnosticError("HAMUR_E1399", diagnostic("HAMUR_E1399", { route: shown(route), name }))
        const key = (entry as { cacheKey?: unknown }).cacheKey
        if (key !== undefined && typeof key !== "string")
          throw new DiagnosticError("HAMUR_E1400", diagnostic("HAMUR_E1400", { route: shown(route), key: show(key) }))
        cacheKey = key as string | undefined
      }
      const given = (wrapped ? params : entry) as EntryParams
      const set: EntryParams = {}
      const query = new URLSearchParams()
      for (const [name, value] of Object.entries(given)) {
        if (own.some((info) => info.name === name) || !route.searchKeys) {
          set[name] = value
          continue
        }
        if (!route.searchKeys.includes(name))
          throw new DiagnosticError(
            "HAMUR_E1405",
            diagnostic("HAMUR_E1405", {
              route: shown(route),
              name,
              path: route.path,
              keys: route.searchKeys.join(", "),
            }),
          )
        if (value === undefined) continue
        if (!(typeof value === "string" || (Array.isArray(value) && value.every((item) => typeof item === "string"))))
          throw new DiagnosticError(
            "HAMUR_E1406",
            diagnostic("HAMUR_E1406", { route: shown(route), name, value: JSON.stringify(value) }),
          )
        for (const item of [value].flat()) query.append(name, item)
      }
      for (const info of own)
        if (
          !info.optional &&
          (set[info.name] === undefined ||
            (info.array && Array.isArray(set[info.name]) && set[info.name]!.length === 0))
        )
          throw new DiagnosticError("HAMUR_E1401", diagnostic("HAMUR_E1401", { route: shown(route), name: info.name }))
      for (const name of Object.keys(set))
        if (!own.some((info) => info.name === name))
          throw new DiagnosticError(
            "HAMUR_E1402",
            diagnostic("HAMUR_E1402", { route: shown(route), name, path: route.path }),
          )
      for (const info of own) {
        const value = set[info.name]
        if (value === undefined) continue
        const valid = info.array
          ? Array.isArray(value) && value.every((item) => typeof item === "string")
          : typeof value === "string"
        if (!valid)
          throw new DiagnosticError(
            "HAMUR_E1403",
            diagnostic("HAMUR_E1403", {
              route: shown(route),
              name: info.name,
              value: JSON.stringify(value),
              array: info.array ? " array" : "",
            }),
          )
        for (const item of [value].flat()) {
          if (matchers[info.name]?.(item) === false)
            throw new DiagnosticError(
              "HAMUR_E1404",
              diagnostic("HAMUR_E1404", {
                route: shown(route),
                name: info.name,
                value: JSON.stringify(item),
                matcher: String(route.matchers![info.name]),
              }),
            )
        }
      }
      const text = query.toString()
      return { params: set, ...(cacheKey === undefined ? {} : { cacheKey }), ...(text ? { query: text } : {}) }
    })
  }

  /** The union of the `searchKeys` of every layout loader and every loader of `route`'s chain; fails naming the first loader that declares none. */
  function queryKeys(route: RouteRecord): string[] {
    const loaders = [
      ...hamur.layouts.flatMap((layout) =>
        layout.loader === undefined ? [] : [{ file: layout.loader, keys: layout.searchKeys }],
      ),
      ...(chainOf(hamur.routes, route) ?? [route]).flatMap((record) =>
        record.hasLoader ? [{ file: record.loader!, keys: record.searchKeys }] : [],
      ),
    ]
    const missing = loaders.find((loader) => !loader.keys)
    if (missing)
      throw new DiagnosticError(
        "HAMUR_E1407",
        diagnostic("HAMUR_E1407", { route: shown(route), file: shownFile(missing.file) }),
      )
    return loaders.flatMap((loader) => loader.keys!)
  }

  async function setsOf(route: RouteRecord): Promise<Entry[]> {
    const known = resolved.get(route)
    if (known) return known
    const above = parents.get(route)
    const inherited = new Set(above ? paramsOf(above.path).map((info) => info.name) : [])
    const own = paramsOf(route.path).filter((info) => !inherited.has(info.name))
    const sets: Entry[] = above ? [] : await ask(route, undefined, own)
    if (above) {
      for (const parent of distinctParams(await setsOf(above))) {
        for (const entry of await ask(route, parent, own))
          sets.push({ ...entry, params: { ...parent, ...entry.params } })
      }
    }
    resolved.set(route, sets)
    return sets
  }

  const seeds: string[] = []
  const fixed: FixedParamsTable = {}
  const keys = new Map<string, string>()
  const queries = new Map<string, Set<string>>()
  const reads = readsPayloadFiles(options) && runtimeName(options.preset) !== "static"
  for (const route of records.filter((record) => record.entries)) {
    const sets = await setsOf(route)
    const paths = sets.map(({ params }) =>
      locationHref(hamur.routes, { name: route.name, params } as RouteLocation, "/"),
    )
    const distinct = [...new Set(paths)]
    for (const path of distinct)
      if (path.split("/").includes("_search"))
        throw new DiagnosticError("HAMUR_E1408", diagnostic("HAMUR_E1408", { path }))
    let listed = 0
    const narrowedAt: string[] = sets.map(() => "")
    if (sets.some((entry) => entry.query)) {
      if (!reads) {
        if (runtimeName(options.preset) === "static")
          log.warn(
            `entries of ${shown(route)} lists a query, which the static preset does not read: it reads a page's file for every query`,
          )
      } else {
        const union = queryKeys(route)
        sets.forEach(({ query }, index) => {
          const narrowed = query ? narrowSearch(query, union).slice(1) : ""
          if (!narrowed) return
          const path = canonical(paths[index]!)
          const length = queryFolder(narrowed).length
          if (length > QUERY_FOLDER_MAX)
            throw new DiagnosticError(
              "HAMUR_E1409",
              diagnostic("HAMUR_E1409", { route: shown(route), length, path: paths[index]!, max: QUERY_FOLDER_MAX }),
            )
          const known = queries.get(path) ?? new Set()
          if (!known.has(narrowed)) listed++
          queries.set(path, known.add(narrowed))
          narrowedAt[index] = narrowed
        })
      }
    }
    if (distinct.length)
      log.info(
        `Prerender entries of ${route.path}: ${listed ? `${distinct.length} path${distinct.length === 1 ? "" : "s"}, ${listed} quer${listed === 1 ? "y" : "ies"}` : distinct.join(", ")}`,
      )
    if (route.fixedParams) fixed[route.name] = fixedParamsOf(route.path, distinctParams(sets))
    const pathKeys = new Map<string, Array<[query: string, cacheKey: string | undefined]>>()
    sets.forEach(({ cacheKey }, index) => {
      const path = canonical(paths[index]!)
      pathKeys.set(path, [...(pathKeys.get(path) ?? []), [narrowedAt[index]!, cacheKey]])
    })
    for (const [path, pairs] of pathKeys) {
      const key = pathCacheKey(pairs)
      if (key !== undefined) keys.set(path, key)
    }
    seeds.push(...distinct)
  }
  return { seeds, fixed, keys, queries }
}

/**
 * The stored key of a page from the `cacheKey` of each of its entries, with the query file each one writes: the last key given when
 * none writes a query file, else every query with its own key, so a changed key, or a query added or removed, renders the page and
 * its query files again; none when an entry of a query file has no key.
 */
function pathCacheKey(pairs: Array<[query: string, cacheKey: string | undefined]>): string | undefined {
  if (pairs.every(([query]) => query === "")) return pairs.findLast(([, key]) => key !== undefined)?.[1]
  if (pairs.some(([query, key]) => query !== "" && key === undefined)) return undefined
  const own = pairs.findLast(([query, key]) => query === "" && key !== undefined)?.[1]
  const each = [...new Map(pairs.filter(([query]) => query !== "")).entries()].sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  )
  return JSON.stringify([own ?? null, each])
}

/** The param sets of `entries`, each once, whatever the number of queries listed beside one. */
function distinctParams(entries: Entry[]): EntryParams[] {
  const seen = new Map<string, EntryParams>()
  for (const { params } of entries) {
    const key = JSON.stringify(Object.entries(params).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
    if (!seen.has(key)) seen.set(key, params)
  }
  return [...seen.values()]
}

/**
 * Requests each route from the built server in process and writes `<path>/index.html` and `<path>/_payload.json` into
 * `.output/public`.
 */
let prerendering = 0

/** Files the build writes after the prerender; each has a rule of its own, which a `/**` rule with `prerender: true` merges into. */
const BUILD_FILES = new Set([`/${VERSION_FILE}`, `/${SERVICE_WORKER_FILE}`])

/** The build's own route table needs the matcher functions the app's entries register, so the files are imported here. */
/** `prerender.routes`, called once with the page paths without params, and checked as the array is. */
async function routeList(hamur: HamurContext, records: RouteRecord[]): Promise<string[]> {
  const given = hamur.options.prerender.routes
  if (typeof given !== "function") return given ?? []
  const staticPaths = [
    ...new Set(
      records
        .map((route) => route.path)
        .filter((path) => !isDynamicPage(path))
        .map(pageUrl),
    ),
  ].sort()
  let result: unknown
  try {
    result = await given({ staticPaths })
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1410",
      diagnostic("HAMUR_E1410", { message: error instanceof Error ? error.message : String(error) }),
    )
  }
  if (!Array.isArray(result)) throw new DiagnosticError("HAMUR_E1411", diagnostic("HAMUR_E1411", { got: show(result) }))
  for (const path of result)
    if (typeof path !== "string" || !path.startsWith("/"))
      throw new DiagnosticError("HAMUR_E1412", diagnostic("HAMUR_E1412", { got: show(path) }))
  return result
}

export async function registerParamMatchers(hamur: HamurContext): Promise<void> {
  const loaded = await Promise.all(
    hamur.params.map(
      async (entry) =>
        [
          entry.name,
          {
            file: relative(hamur.options.rootDir, entry.file).split(sep).join("/"),
            match: ((await import(pathToFileURL(entry.file).href)) as { match: (value: string) => unknown }).match,
          },
        ] as const,
    ),
  )
  setParamMatchers(Object.fromEntries(loaded))
}

export interface PrerenderOptions {
  /** `--force`, which ignores the prerender store and rewrites it. */
  force?: boolean
  /** `--debug-prerender`, which stops at the first failing page with its mapped stack. */
  debug?: boolean
  /** Crawl every static route without writing a file; `prerender:page` runs, `prerender.failOnError` does not fail on a 4xx answer. */
  checkOnly?: boolean
  /** The folder of the server build to load, `.output/server` when unset. */
  server?: string
}

/** The first failing page of a `--debug-prerender` build. */
export class PrerenderStop extends Error {}

/** `prerender.workers`, `"auto"` read as every core but the main thread's. */
export function prerenderWorkers(workers: number | "auto"): number {
  return workers === "auto" ? Math.max(1, navigator.hardwareConcurrency - 1) : workers
}

function startServer(hamur: HamurContext, server = serverOutDir(hamur)): Promise<PrerenderServer> {
  const { app, prerender } = hamur.options
  const entry = {
    entry: join(server, "index.mjs"),
    base: app.baseURL.replace(/\/+$/, ""),
    sharedData: prerender.sharedData,
  }
  const workers = prerenderWorkers(prerender.workers)
  return (
    workers > 1
      ? workerPool(entry, { workers, concurrency: Math.max(1, prerender.concurrency), flag: PRERENDER_GLOBAL })
      : inProcessServer(entry)
  ).catch(envFailure)
}

export async function prerender(
  hamur: HamurContext,
  preset: Preset,
  { force = false, debug = false, checkOnly = false, server }: PrerenderOptions = {},
): Promise<PrerenderResult> {
  await registerParamMatchers(hamur)
  const marked = globalThis as Record<string, unknown>
  if (prerendering++ === 0) marked[PRERENDER_GLOBAL] = true
  const held: { server?: Promise<PrerenderServer> } = {}
  try {
    return await prerenderRoutes(
      hamur,
      preset,
      force,
      debug,
      checkOnly,
      () => (held.server ??= startServer(hamur, server)),
    )
  } finally {
    await held.server?.then(
      (server) => server.close(),
      () => {},
    )
    if (--prerendering === 0) delete marked[PRERENDER_GLOBAL]
  }
}

async function prerenderRoutes(
  hamur: HamurContext,
  preset: Preset,
  force: boolean,
  debug: boolean,
  checkOnly: boolean,
  loadServer: () => Promise<PrerenderServer>,
): Promise<PrerenderResult> {
  const { options } = hamur
  const log = buildLogger("hamur")
  const everything = preset.prerender !== undefined || checkOnly
  if (!everything && wasSet(options, "prerender.errorPages"))
    log.warn(diagnostic("HAMUR_W1204", diagnostic("HAMUR_W1204", { preset: options.preset })))
  const crawl =
    checkOnly || (wasSet(options, "prerender.crawl") ? options.prerender.crawl : preset.prerender?.crawl === true)
  const cacheDir = prerenderCacheDir(options.buildDir)
  const bodyDir = join(options.buildDir, `prerender-${crypto.randomUUID()}`)
  let storing = false
  let bundle = ""
  let reusable: PrerenderIndex | undefined
  if (options.prerender.cache && !checkOnly) {
    if (hasHook(hamur.hooks, "prerender:page")) {
      const by = kitState(hamur).prerenderPageBy
      log.info(`prerender.cache: off while prerender:page is used${by.length ? ` (by ${by.join(", ")})` : ""}`)
    } else {
      storing = true
      bundle = `${await bundleHash(serverOutDir(hamur), hamur.manifest)}:${options.prerender.format}`
      const index = force ? undefined : await readPrerenderIndex(cacheDir)
      if (index?.bundle === bundle && index.crawl === crawl) reusable = index
    }
  }
  const records = flatten(hamur.routes).filter((route) => !route.pathless)
  const rules = createRouteRules(hamur.routeRules)
  const leftOut = new Set<string>()
  const filter = hamur.routeFilter
  const allPages = filter && createRouteTable(lazyRoutes(filter.all))
  const isPage = (path: string) => {
    try {
      return allPages!.match(path) !== undefined
    } catch {
      return false
    }
  }
  const excluded = (path: string) => {
    if (filter && !filter.matches(path) && isPage(path)) return true
    const left = rules.match(path).rule.prerender === false || ignoredBy(options.prerender.ignore, path)
    if (left) leftOut.add(path)
    return left
  }
  const guarded = new Set<string>()
  const warnUnguarded = () => {
    for (const { key, entries } of routeRuleKeys(hamur.routeRules)) {
      if (entries.some((entry) => entry.ensureStatic === true) && !guarded.has(key))
        log.warn(diagnostic("HAMUR_W1205", diagnostic("HAMUR_W1205", { key: JSON.stringify(key) })))
    }
  }
  const reportLeftOut = () => {
    if (checkOnly) return
    warnUnguarded()
    if (leftOut.size)
      log.info(
        `Prerender left out ${leftOut.size} path${leftOut.size === 1 ? "" : "s"} (prerender: false or prerender.ignore): ${[...leftOut].sort().join(", ")}`,
      )
  }
  const layoutLoaders = hamur.layouts.some((layout) => layout.loader !== undefined)
  const staticPages =
    !everything && options.prerender.staticPages && !layoutLoaders
      ? loaderFreePaths(hamur.routes).filter((path) => rules.match(path).rule.ssr !== false)
      : []
  const pageRecords = leaves(hamur.routes)
  const problems: string[] = []
  const summarize = (htmlPaths: string[]) => {
    if (everything) return
    const table = createRouteTable(lazyRoutes(hamur.routes))
    const writtenRoutes = new Set(htmlPaths.map((path) => table.match(path)?.chain.at(-1)?.path))
    const onDemand = leaves(hamur.routes).filter(
      (route) => !route.fixedParams && (isDynamicPage(route.path) || !writtenRoutes.has(route.path)),
    ).length
    hamur.prerenderSummary = `${htmlPaths.length} prerendered, ${onDemand} on demand`
  }
  const reportUnseen = (matched: Set<string | undefined>): string[] => {
    if (checkOnly) return []
    const unseen = pageRecords.filter((route) => {
      if (matched.has(route.path)) return false
      const { prerender } = rules.match(probeOf(route.path)).rule
      if (
        prerender === false ||
        (!isDynamicPage(route.path) && ignoredBy(options.prerender.ignore, pageUrl(route.path)))
      )
        return false
      return everything || prerender === true
    })
    if (options.prerender.onUnseenRoutes === "ignore" || !unseen.length) return unseen.map((route) => route.path)
    const shown = unseen
      .map((route) => `${route.path} (${relative(options.rootDir, route.file).split(sep).join("/")})`)
      .sort()
    const message = diagnostic("HAMUR_W1206", { paths: shown.join(", ") })
    if (options.prerender.onUnseenRoutes === "fail") problems.push(message)
    else log.warn(diagnostic("HAMUR_W1206", message))
    return unseen.map((route) => route.path)
  }
  const named = await routeList(hamur, records)
  const listed = new Set<string>(named)
  const fullRender = options.ssr === false ? new Set(named.map(canonical)) : new Set<string>()
  const entered: Awaited<ReturnType<typeof entrySeeds>> = records.some((route) => route.entries)
    ? await entrySeeds(hamur, records, await loadServer())
    : { seeds: [], fixed: {}, keys: new Map(), queries: new Map() }
  const entryPaths = entered.seeds
  if (!checkOnly) hamur.fixedParams = entered.fixed
  const seedSet = new Set<string>([
    ...(everything
      ? [
          "/",
          ...records
            .map((route) => route.path)
            .filter((path) => !isDynamicPage(path))
            .map(pageUrl),
        ]
      : []),
    ...(everything ? hamur.serverRoutes.filter(isFeedRoute).map((route) => route.path) : []),
    ...(everything && options.app.manifest ? [`/${MANIFEST_FILE}`] : []),
    ...(options.server.openapi && options.server.openapi.prerender ? [options.server.openapi.path] : []),
    ...staticPages,
    ...rules.prerenderPaths().filter((path) => !BUILD_FILES.has(path)),
    ...entryPaths,
    ...listed,
    ...(everything
      ? Object.entries(hamur.routeRules ?? {}).flatMap(([pattern, rule]) =>
          !Array.isArray(rule) && typeof rule.rewrite === "string" && !/[*:\s]/.test(pattern) ? [pattern] : [],
        )
      : []),
    ...(everything ? redirectEntries(options).map(({ from }) => from) : []),
  ])
  const before = new Set(seedSet)
  await hamur.hooks.callHook("prerender:routes", seedSet)
  for (const path of seedSet) if (!before.has(path)) listed.add(path)
  const seeds = [...new Set([...seedSet].map(canonical))].filter((path) => !excluded(path))
  if (!seeds.length) {
    reportLeftOut()
    const skipped = reportUnseen(new Set())
    summarize([])
    if (problems.length) throw new Error(problems.join("\n"))
    return {
      routes: [],
      pages: [],
      skipped,
      isr: [],
      payloads: [],
      empty: [],
      lookups: [],
      failed: [],
      exists: async () => false,
    }
  }

  if (options.prerender.conflict !== "ignore" && !checkOnly) {
    const asked = new Set(seeds)
    const lines = prerenderConflicts(
      hamur,
      [...listed].map(canonical).filter((path) => asked.has(path)),
    ).map(({ path, files }) =>
      diagnostic("HAMUR_W1207", {
        path,
        files: files.length === 2 ? files.join(" and ") : `${files.slice(0, -1).join(", ")} and ${files.at(-1)}`,
        kept: files[0]!,
      }),
    )
    if (lines.length && options.prerender.conflict === "error") throw new Error(lines.join("\n"))
    for (const line of lines) log.warn(diagnostic("HAMUR_W1207", line))
  }

  const server = await loadServer()
  await server.takeFunctionCalls()
  const base = options.app.baseURL.replace(/\/+$/, "")
  const publicOrigin = startOrigin(options.app.origin, process.env)
  const publicDir = join(options.outputDir, "public")
  const table = createRouteTable(lazyRoutes(hamur.routes))

  const pagePaths = new Set(
    records
      .map((route) => route.path)
      .filter((path) => !isDynamicPage(path))
      .map(pageUrl)
      .map(trimSlash),
  )
  const getRoutes = createRouter<{ route?: ServerRouteRecord }>({ escapes: false })
  const inserted = new Set<string>()
  const getPaths = [
    ...hamur.serverRoutes
      .filter((route) => route.method === undefined || route.method === "GET")
      .map((route) => route.path),
    ...[options.server.openapi, options.server.graphql].flatMap((feature) => (feature ? [feature.path] : [])),
  ]
  for (const path of getPaths) {
    if (inserted.has(path)) continue
    inserted.add(path)
    const answering = hamur.serverRoutes.filter((route) => route.path === path)
    const route = answering.find(({ method }) => method === "GET") ?? answering.find(({ method }) => !method)
    getRoutes.insert(path, route ? { route } : {})
  }

  /** The handler with `authorize` that answers `path`, as `<file>#<export>`; a page of the same shape answers HTML instead. */
  function checkedBy(path: string): string | undefined {
    try {
      const route = getRoutes.match(path)?.data.route
      const page = table.match(path)?.chain.at(-1)
      if (!route?.fn.authorize || (page && expandOptional(page.path).some((pattern) => sameShape(pattern, route.path))))
        return undefined
      return `${relative(options.rootDir, route.fn.file).split(sep).join("/")}#${route.fn.export}`
    } catch {
      return undefined
    }
  }

  /** A crawled link to a file of `public/`, or to a file-like path that no route answers, is not a page. */
  async function isFileLink(path: string): Promise<boolean> {
    const name = fileName(path).replace(/^\/+/, "")
    const own = name && inside(options.publicDir, name)
    if (own && (await isFile(own))) return true
    if (path.slice(path.lastIndexOf("/") + 1).indexOf(".") <= 0) return false
    if (pagePaths.has(trimSlash(path))) return false
    try {
      return getRoutes.match(path) === undefined
    } catch {
      return true
    }
  }

  const kept = new Set<string>()
  const claimed = new Set<string>()
  const below = new Map<string, string>()
  const pageFiles = new Set<string>()

  /** Registers `name` as a file; throws when a parent is already a file or `name` is already a directory. */
  function claim(name: string): void {
    const parts = name.split("/")
    for (let i = 1; i < parts.length; i++) {
      const parent = parts.slice(0, i).join("/")
      if (claimed.has(parent)) throw new DiagnosticError("HAMUR_E1413", diagnostic("HAMUR_E1413", { name, parent }))
    }
    const inner = below.get(name)
    if (inner) throw new DiagnosticError("HAMUR_E1414", diagnostic("HAMUR_E1414", { name, inner }))
    claimed.add(name)
    for (let i = 1; i < parts.length; i++) {
      const parent = parts.slice(0, i).join("/")
      if (!below.has(parent)) below.set(parent, name)
    }
  }

  const routeFiles = new Map(records.map((route) => [route.name, route.file]))
  /** The file a page is written to under `prerender.format`; the home page and a path with an extension keep their names. */
  const pageFile = (path: string): string => {
    const directory = htmlFile(path)
    const format = options.prerender.format
    if (format === "directory" || extname(path) || directory === "/index.html") return directory
    if (format === "preserve") {
      const file = routeFiles.get(table.match(path)?.chain.at(-1)?.name ?? "")
      if (file === undefined || basename(file, extname(file)) === "index") return directory
    }
    return `${path.replace(/\/+$/, "")}.html`
  }

  const nameOf = (file: string) => fileName(file).replace(/^\/+/, "")

  const routeByName = new Map(flatten(hamur.routes).map((route) => [route.name, route]))
  const loads = (route: RouteRecord): boolean =>
    route.hasLoader === true ||
    route.sharedLoader === true ||
    route.searchKeys !== undefined ||
    Object.values(route.slots ?? {}).some((slot) => flatten([...slot.routes, ...slot.intercepts]).some(loads))
  /** Whether the page of the payload key `key` renders a route with a loader: of its chain, of a layout or of a slot; a key with a query does. */
  function rendersLoader(key: string): boolean {
    if (layoutLoaders || key.includes("?")) return true
    const chain = table.match(key)?.chain
    return (
      !chain ||
      chain.some((entry) => {
        const route = routeByName.get(entry.name)
        return !route || loads(route)
      })
    )
  }

  /** Writes a prerendered file; a file the app's `public/` already has stays. Returns whether it was written. */
  async function write(
    file: string,
    body: string | Uint8Array | (() => Promise<string | Uint8Array | StoredBody>),
    skipped: string,
  ): Promise<boolean> {
    const name = nameOf(file)
    const own = inside(options.publicDir, name)
    if (own && (await isFile(own))) {
      if (!kept.has(name) && !checkOnly) {
        kept.add(name)
        log.info(`Keeping ${relative(options.rootDir, own)}; ${skipped}`)
      }
      return false
    }
    if (checkOnly) {
      if (typeof body === "function") await body()
      return true
    }
    const target = inside(publicDir, name)
    if (!target) throw new Error(`cannot write ${name} outside the output`)
    claim(name)
    await mkdir(dirname(target), { recursive: true })
    const content = typeof body === "function" ? await body() : body
    if (typeof content === "string" || content instanceof Uint8Array) await Bun.write(target, content)
    else await copyFile(content.file, target)
    return true
  }

  const queue = [...seeds]
  const seen = new Set(queue)
  const written: string[] = []
  const htmlPaths: string[] = []
  const failures: string[] = []
  const redirects = new Map<string, { location: string; status: number }>()
  const pages: PrerenderedPage[] = []
  const middlewareRedirects = new Map<string, string>()
  const linkedFrom = new Map<string, string>()
  let skippable = false
  const ids = new Map<string, Set<string>>()
  const fragments: { from: string; to: string; id: string }[] = []
  const shells: ShellTable = {}
  if (!checkOnly) hamur.shells = shells
  const failedAnswers: Array<{ path: string; status: number; from?: string }> = []
  const isrPaths: string[] = []

  /** The seed of an `isr` path on bun and node, its answer's headers without the ones each answer makes for itself. */
  async function writeSeed(
    path: string,
    status: number,
    headers: Headers,
    body: string | Uint8Array,
    tags: string[],
  ): Promise<void> {
    const own = new Set([...SEED_DROPPED, options.server.requestIdHeader.toLowerCase()])
    const dir = join(serverOutDir(hamur), isrSeedDir(path))
    await mkdir(dir, { recursive: true })
    await Bun.write(join(dir, "index.html"), body)
    await Bun.write(
      join(dir, "index.json"),
      `${JSON.stringify({ status, headers: [...headers].filter(([name]) => !own.has(name)), tags: [...new Set(tags)].toSorted() })}\n`,
    )
  }

  function failStatus(path: string, status: number, label = path): void {
    const from = linkedFrom.get(path)
    if (status >= 400) failedAnswers.push({ path, status, ...(from === undefined ? {} : { from }) })
    if (checkOnly && status >= 400) return
    if (status >= 400) skippable = true
    failures.push(`${label}: ${status}${from === undefined ? "" : ` (linked from ${from})`}`)
  }

  /** A link to a value a `dynamicParams = false` page does not list is the 404 the server answers, so nothing is written for it. */
  function unlisted(path: string): boolean {
    const { fixed } = entered
    if (!Object.keys(fixed).length) return false
    try {
      const match = table.match(path)
      return (
        match !== undefined &&
        match.chain.some((route) => Object.hasOwn(fixed, route.name) && !isListed(fixed[route.name]!, match.params))
      )
    } catch {
      return false
    }
  }

  /** A file of the build below `app.buildAssetsDir`, which no answer of a route takes the place of. */
  async function isBuildFile(path: string): Promise<boolean> {
    if (!path.startsWith(assetsPath(options.app.buildAssetsDir))) return false
    const own = inside(publicDir, fileName(path).replace(/^\/+/, ""))
    return own !== undefined && (await isFile(own))
  }

  /** Queues a crawled link, or with `handed` a path a handler or a hook named, which may be below `app.buildAssetsDir`. */
  async function follow(href: string, from: string, handed = false): Promise<void> {
    const next = linkPath(
      href,
      `${ORIGIN}${base}${from}`,
      options.app.baseURL,
      !handed && options.app.buildAssetsDir,
      publicOrigin,
    )
    if (next === undefined || seen.has(next)) return
    seen.add(next)
    if (handed && (await isBuildFile(next))) return
    linkedFrom.set(next, from)
    if (excluded(next) || unlisted(next) || (await isFileLink(next))) return
    queue.push(next)
  }

  const cookiePages = new Set<string>()
  const keys = new Map<string, string>()
  const stored = new Map<string, StoredPage>()
  const payloadFiles = new Map<string, string>()
  const payloadDocuments = new Map<string, string>()
  let reused = 0

  async function writePayloadFile(
    path: string,
    html: string,
    islandKeys: readonly string[],
    files: string[],
    htmlName?: string,
    query = "",
    full?: string,
  ): Promise<void> {
    const asked = query ? `${path}?${query}` : path
    const text = payloadText(html, options.appId)
    if (text === undefined) {
      if (!everything || !loadsEntry(html, hamur.manifest)) return
      throw new DiagnosticError("HAMUR_E1415", diagnostic("HAMUR_E1415", { id: payloadId(options.appId) }))
    }
    const {
      route,
      data = {},
      deps = {},
      urlReads = {},
      state = {},
      modules,
      buildId,
      serverRendered,
      omitted = [],
      status,
      documentComponents = [],
    } = parse(text, undefined, KEEP_PAYLOAD_TYPES) as PagePayload
    // the browser runs this page's loads on a direct visit too
    if (!everything && serverRendered === false) return
    const shell =
      serverRendered === false && (layoutLoaders || table.match(path)?.chain.some((entry) => entry.hasLoader))
    if (shell || omitted.length) {
      let fullText = full
      if (fullText === undefined) {
        const answer = await server.ask({ path: asked, accept: "text/html", fullPayload: true })
        if (REDIRECT_STATUS.has(answer.status)) return
        if (!isOk(answer)) return failStatus(asked, answer.status, asked)
        fullText = answerText(answer)
        islandKeys = answer.islandKeys
      }
      const fullPayload = payloadText(fullText, options.appId)
      if (fullPayload === undefined) return
      const answered = parse(fullPayload, undefined, KEEP_PAYLOAD_TYPES) as PagePayload
      const routes = answered.data ?? {}
      for (const name of shell ? Object.keys(routes) : omitted) {
        if (!(name in routes)) continue
        data[name] = routes[name]
        if (answered.urlReads && name in answered.urlReads) urlReads[name] = answered.urlReads[name]
      }
      Object.assign(deps, answered.deps)
      for (const name of answered.documentComponents ?? [])
        if (!documentComponents.includes(name)) documentComponents.push(name)
    }
    const name = payloadFile(path, query)
    if (
      await write(
        name,
        stringify(
          {
            route,
            data,
            ...(Object.keys(deps).length ? { deps } : {}),
            ...(Object.keys(urlReads).length ? { urlReads } : {}),
            state,
            ...(modules ? { modules } : {}),
            ...(status === undefined ? {} : { status }),
            ...(buildId === undefined ? {} : { buildId }),
            ...(islandKeys.length ? { islandKeys } : {}),
            ...(documentComponents.length ? { documentComponents: documentComponents.sort() } : {}),
          },
          "payload",
          undefined,
          undefined,
          undefined,
          { ids: deferredIds(data) },
        ),
        `the payload file of ${asked} is not written`,
      )
    ) {
      files.push(nameOf(name))
      payloadFiles.set(payloadKey(path, query), nameOf(name))
      if (htmlName !== undefined) payloadDocuments.set(nameOf(name), htmlName)
    }
  }

  /**
   * Renders the page at `path` for each query `entries` listed for it, with every route's data, through the checks of the page's own
   * render (`ask` holds its flags); asked before the page's document is written, since the server answers a path whose document is on
   * disk with that file, whatever its query. A query those checks refuse, or that redirects, writes no file.
   */
  async function renderQueries(
    path: string,
    ask: Omit<PrerenderAsk, "path">,
  ): Promise<Array<{ query: string; text: string; islandKeys: string[] }>> {
    const rendered: Array<{ query: string; text: string; islandKeys: string[] }> = []
    for (const query of entered.queries.get(path) ?? []) {
      const asked = `${path}?${query}`
      const response = await withoutServerIslands({ ...ask, path: asked, fullPayload: true }, asked)
      if (!response || refusedData(asked, response) || refusedNonce(asked, response)) continue
      if (response.middlewareRedirect || REDIRECT_STATUS.has(response.status)) continue
      if (!isOk(response)) {
        failStatus(asked, response.status, asked)
        continue
      }
      if (new Headers(response.headers).getSetCookie().length) cookiePages.add(asked)
      rendered.push({ query, text: answerText(response), islandKeys: response.islandKeys })
    }
    return rendered
  }

  /** Whether `writePayloadFile` writes a file for a page whose document is `html`, read before anything else is asked for it. */
  function writesPayloadFile(html: string): boolean {
    const text = payloadText(html, options.appId)
    if (text === undefined) return false
    return everything || (parse(text, undefined, KEEP_PAYLOAD_TYPES) as PagePayload).serverRendered !== false
  }

  /** Refuses an answer whose data no stored file may hold: a call to a function with authorize, or a request read under ensureStatic. */
  function refusedData(path: string, response: PrerenderAnswer): boolean {
    // a shell's deferred loads run here too, and their data is each request's own
    if (!checkOnly && !response.shell && response.checks.length) {
      for (const name of response.checks) refuseCall(path, name)
      return true
    }
    if (response.staticReads.length) {
      for (const read of response.staticReads) failures.push(`${path}: ${read}`)
      return true
    }
    return false
  }

  /** Refuses an answer that carries a CSP nonce, which is made per request. */
  function refusedNonce(path: string, response: PrerenderAnswer): boolean {
    if (!response.nonce) return false
    if (options.server.csp && options.server.csp.mode === "nonce") {
      skippable = true
      failures.push(
        `${path}: server.csp.mode "nonce" cannot be used with a prerendered page: a nonce is made per request; set server.csp.mode to "hash" or "auto"`,
      )
      return true
    }
    failures.push(
      `${path}: the page carries a CSP nonce; a prerendered page cannot use one (allow the import map with its sha256 source)`,
    )
    return true
  }

  let htmlWritten = false

  /** Runs `prerender:page` for a file that is about to be written, then follows the paths the hooks queued. */
  async function writePage(
    page: PrerenderPage,
    file: string,
    skipped = `the prerendered page ${page.path} is not written`,
    stored?: string,
  ): Promise<boolean> {
    const content = stored === undefined ? () => page.body : storedBody(page, stored)
    const queued: string[] = []
    page.prerenderRoutes = (...paths) => {
      queued.push(...paths)
    }
    const wrote = await write(
      file,
      async () => {
        await hamur.hooks.callHook("prerender:page", page)
        return content()
      },
      skipped,
    )
    if (stored !== undefined) await rm(stored, { force: true })
    if (!wrote) return false
    pages.push({ path: page.path, status: page.status, file: nameOf(file) })
    for (const next of queued) await follow(next, page.path, true)
    return true
  }

  /** The answer to `asked`, or `undefined` when its render wrote a server island, which a static site cannot answer. */
  async function withoutServerIslands(asked: PrerenderAsk, page: string): Promise<PrerenderAnswer | undefined> {
    const response = await server.ask({
      ...asked,
      ...(everything && !checkOnly ? { islands: true } : {}),
      ...(debug ? { errors: true } : {}),
    })
    if (debug && response.errors.length && response.status >= 400)
      throw new PrerenderStop(await stopMessage(page, response.errors[0]!))
    const { islands } = response
    if (!islands.length) return response
    problems.push(
      `Server islands need a server preset (page ${page} uses ${islands.length === 1 ? islands[0] : `${islands.slice(0, -1).join(", ")} and ${islands.at(-1)}`})`,
    )
    return undefined
  }

  const stopMessage = async (path: string, stack: string) =>
    `Prerender stopped at ${path} (--debug-prerender)\n${await mapStack(stack, serverOutDir(hamur), options.rootDir)}`

  async function fetchRoute(path: string): Promise<void> {
    const shellRule = rules.match(path).rule.prerender === "shell"
    if (shellRule && !everything && options.server.csp) {
      failures.push(
        `${path}: prerender: "shell" cannot be used with server.csp; the holes are inline scripts written per request, which the shell's policy cannot allow`,
      )
      return
    }
    const matchedRules = rules.match(path)
    for (const { pattern, rule } of matchedRules.matches) if (rule.ensureStatic === true) guarded.add(pattern)
    const collectsTags =
      !everything && isrSeconds(matchedRules.rule) !== undefined && ISR_STORED_PRESETS.has(preset.name)
    const onDemand = !everything && isrSeconds(matchedRules.rule) !== undefined
    const response = await withoutServerIslands(
      {
        path,
        accept: "text/html",
        routes: true,
        ...(onDemand ? {} : { bodyDir }),
        ...(fullRender.has(path) ? { fullRender: true } : {}),
        ...(shellRule ? { shell: true } : {}),
        ...(matchedRules.rule.ensureStatic === true ? { staticReads: true } : {}),
        ...(collectsTags ? { cacheTags: true } : {}),
      },
      path,
    )
    if (!response) return
    const building = response.shell
    if (refusedData(path, response)) return
    const seedTags = collectsTags ? response.cacheTags : undefined
    const handed = response.routes
    if (building?.refused) {
      failures.push(`${path}: ${building.refused}`)
      return
    }
    const headers = new Headers(response.headers)
    const location = headers.get("location")
    if (response.middlewareRedirect) {
      middlewareRedirects.set(path, location ?? "")
      return
    }
    if (refusedNonce(path, response)) return
    if (REDIRECT_STATUS.has(response.status) && location) {
      redirects.set(path, { location, status: response.status })
      await follow(location, path)
      return
    }
    if (response.status < 200 || response.status > 299) {
      failStatus(path, response.status)
      return
    }
    if (headers.getSetCookie().length) cookiePages.add(path)
    const type = headers.get("content-type") ?? ""
    const isHtml = type.startsWith("text/html")
    const { body } = response
    const html = typeof body === "string" && isHtml ? body : ""
    const links = isHtml ? pageLinks(html) : []
    const file = isHtml ? pageFile(path) : path
    const dropped = building?.shell && everything ? omittedRoutes(html, options.appId) : []
    let htmlName: string | undefined
    if (dropped.length) {
      failures.push(
        `${path}: the payload of a shell leaves out the data of ${dropped.join(", ")} (serialization "never", or "auto" over ${AUTO_SERIALIZATION_LIMIT} bytes); on the static preset a shell has no payload file, so its document must hold every route's data`,
      )
      return
    }
    const writesPayload = !checkOnly && isHtml && file !== path && !building && !onDemand
    const queryRenders =
      writesPayload && entered.queries.has(path) && writesPayloadFile(html)
        ? await renderQueries(path, {
            accept: "text/html",
            ...(fullRender.has(path) ? { fullRender: true } : {}),
            ...(matchedRules.rule.ensureStatic === true ? { staticReads: true } : {}),
          })
        : []
    if (building?.shell && !everything) {
      shells[shellKey(path)] = building.shell
      htmlPaths.push(path)
      ids.set(canonical(trimSlash(path)), pageIds(html))
    } else if (onDemand) {
      isrPaths.push(canonical(trimSlash(path)))
      if (seedTags) await writeSeed(canonical(trimSlash(path)), response.status, headers, body, seedTags)
      if (isHtml) {
        htmlPaths.push(path)
        ids.set(canonical(trimSlash(path)), pageIds(html))
      }
    } else {
      pageFiles.add(nameOf(file))
      if (
        await writePage(
          { path, status: response.status, headers: new Headers(headers), body, links, prerenderRoutes: () => {} },
          file,
          undefined,
          response.file,
        )
      ) {
        written.push(path)
        if (isHtml) {
          htmlName = nameOf(file)
          htmlWritten = true
          htmlPaths.push(path)
          ids.set(canonical(trimSlash(path)), pageIds(html))
        }
        const cacheKey = keys.get(path)
        if (storing && cacheKey !== undefined)
          stored.set(path, {
            cacheKey,
            status: response.status,
            files: [nameOf(file)],
            links: crawl && isHtml ? links : [],
            ...(handed.length ? { handed } : {}),
          })
      }
    }
    // A page written as a file of its own name (`/v1.2`) has no directory for `_payload.json`, a shell's holes are filled by its own document, and an `isr` page changes after the build.
    if (writesPayload) {
      const files = stored.get(path)?.files ?? []
      await writePayloadFile(path, html, response.islandKeys, files, htmlName)
      if (payloadFiles.has(path))
        for (const { query, text, islandKeys } of queryRenders)
          await writePayloadFile(path, text, islandKeys, files, undefined, query, text)
    }
    for (const handedPath of handed) await follow(handedPath, path, true)
    if (!crawl || !isHtml) return
    await followLinks(links, path)
  }

  async function followLinks(hrefs: Iterable<string>, path: string): Promise<void> {
    for (const href of hrefs) {
      const id = linkFragment(href, `${ORIGIN}${base}${path}`)
      const to =
        id === undefined
          ? undefined
          : linkPath(href, `${ORIGIN}${base}${path}`, options.app.baseURL, options.app.buildAssetsDir, publicOrigin)
      if (id !== undefined && to !== undefined) fragments.push({ from: path, to, id })
      await follow(href, path)
    }
  }

  /** The path's cacheKey, its entry's before `prerender.cacheKey`; `undefined` when it has none. */
  function cacheKeyOf(path: string): string | undefined {
    const given = entered.keys.get(path)
    if (given !== undefined) return given
    const keyOf = options.prerender.cacheKey
    if (!keyOf) return undefined
    let params: Record<string, string | string[] | undefined> = {}
    try {
      params = table.match(path)?.params ?? {}
    } catch {}
    const key: unknown = keyOf({ path, params })
    if (key === undefined || typeof key === "string") return key
    throw new DiagnosticError("HAMUR_E1416", diagnostic("HAMUR_E1416", { got: show(key) }))
  }

  /** Copies the stored files of a path whose key and bundle are unchanged and crawls its stored links; false when it must render. */
  async function reuse(path: string, cacheKey: string): Promise<boolean> {
    const page = reusable?.pages[path]
    if (!page || page.cacheKey !== cacheKey || !page.files.length) return false
    const sources = page.files.map((name) => storedFile(cacheDir, name))
    for (const source of sources) if (!source || !(await isFile(source))) return false
    for (const { pattern, rule } of rules.match(path).matches) if (rule.ensureStatic === true) guarded.add(pattern)
    const redirect = REDIRECT_STATUS.has(page.status)
    const [main, ...rest] = page.files
    const isHtml = !redirect && main!.endsWith(".html")
    if (!redirect) pageFiles.add(main!)
    const read = (index: number) => async () => ({ file: sources[index]! })
    let htmlName: string | undefined
    if (
      await write(
        main!,
        read(0),
        redirect ? `the redirect page of ${path} is not written` : `the prerendered page ${path} is not written`,
      )
    ) {
      written.push(path)
      pages.push({ path, status: page.status, file: main! })
      if (isHtml) {
        htmlName = main
        htmlWritten = true
        htmlPaths.push(path)
      }
      stored.set(path, page)
      reused++
    }
    const own = nameOf(payloadFile(path))
    const queryDir = `${own.slice(0, -"_payload.json".length)}_search/`
    for (const [index, name] of rest.entries()) {
      if (!(await write(name, read(index + 1), `the payload file of ${path} is not written`))) continue
      if (name === own) {
        payloadFiles.set(path, name)
        if (htmlName !== undefined) payloadDocuments.set(name, htmlName)
        continue
      }
      const query =
        name.startsWith(queryDir) && name.endsWith("/_payload.json")
          ? folderQuery(name.slice(queryDir.length, -"/_payload.json".length))
          : undefined
      if (query !== undefined) payloadFiles.set(payloadKey(path, query), name)
    }
    for (const handedPath of page.handed ?? []) await follow(handedPath, path, true)
    await followLinks(page.links, path)
    return true
  }

  function refuseCall(path: string, name: string): void {
    const problem = `${path} cannot be prerendered: it calls ${name}, which has authorize, and a stored answer is not checked`
    if (!problems.includes(problem)) problems.push(problem)
  }

  async function visit(path: string): Promise<void> {
    const checked = checkOnly ? undefined : checkedBy(path)
    if (checked !== undefined) {
      const refused = linkedFrom.has(path) ? failures : problems
      refused.push(`${path} cannot be prerendered: ${checked} has authorize, and a stored answer is not checked`)
      return
    }
    try {
      const cacheKey = storing ? cacheKeyOf(path) : undefined
      if (cacheKey !== undefined) keys.set(path, cacheKey)
      if (cacheKey !== undefined && (await reuse(path, cacheKey))) return
      await fetchRoute(path)
      if (debug && failures.length)
        throw new PrerenderStop(`Prerender stopped at ${path} (--debug-prerender)\n${failures[0]}`)
    } catch (error) {
      if (error instanceof PrerenderWorkerExit || error instanceof PrerenderStop) throw error
      if (debug)
        throw new PrerenderStop(
          await stopMessage(path, error instanceof Error ? (error.stack ?? error.message) : String(error)),
        )
      failures.push(`${path}: ${messageOf(error)}`)
    }
  }

  /**
   * For each GET server function, its answer to every input a page call recorded and every input
   * `inputs()` lists, as `_hamur/fn/<id>/<hash>.json`. The answers come from the endpoint's GET, so they are the
   * anonymous ones; an error or redirect answer is skipped with a warning and leaves no file. Any other method
   * called in the crawl cannot be answered by a static site, and the build says so once per function.
   */
  async function writeFunctionAnswers(): Promise<void> {
    const calls = await server.takeFunctionCalls()
    const call = (id: string, headers: Record<string, string>, query = "") =>
      server.ask({ path: `/_hamur/fn/${id}${query}`, accept: "application/json", headers, anyStatus: true })
    for (const found of doorFiles(hamur)) {
      for (const fn of found.exports) {
        if (hamur.closedHandlers?.has(fn.id)) continue
        const recorded = calls.get(fn.id) ?? []
        if (fn.method !== "GET") {
          if (recorded.length)
            log.warn(
              diagnostic(
                "HAMUR_W1208",
                diagnostic("HAMUR_W1208", {
                  fn: fn.label,
                  path: recorded[0]!.path.slice(base.length) || "/",
                  method: fn.method,
                }),
              ),
            )
          continue
        }
        if (!fn.prerender && !recorded.length) continue
        if (fn.authorize) {
          for (const { path } of recorded) refuseCall(path.slice(base.length) || "/", fn.source ?? fn.label)
          continue
        }
        const inputs = new Map<string, string>()
        const callers = new Map<string, Set<string>>()
        const add = (input: string, page?: string) => {
          const hash = inputTextHash(input)
          inputs.set(hash, input)
          if (page !== undefined)
            callers.set(hash, (callers.get(hash) ?? new Set()).add(page.slice(base.length) || "/"))
        }
        for (const { input, error, path } of recorded) {
          if (input === undefined) failures.push(`${fn.label}: ${error}`)
          else add(input, path)
        }
        if (fn.prerender) {
          try {
            const listed = await call(fn.id, { [PRERENDER_INPUTS_HEADER]: "inputs" })
            const body = parse(answerText(listed), undefined, KEEP_PAYLOAD_TYPES) as { value?: unknown }
            if (new Headers(listed.headers).get("x-hamur-fn") !== "value" || !Array.isArray(body.value))
              throw new DiagnosticError("HAMUR_E1473", diagnostic("HAMUR_E1473", { status: listed.status }))
            for (const input of body.value) {
              try {
                add(stringify(input, "input"))
              } catch (error) {
                failures.push(`${fn.label}: ${messageOf(error)}`)
              }
            }
          } catch (error) {
            if (error instanceof PrerenderWorkerExit) throw error
            failures.push(`${fn.label}: ${messageOf(error)}`)
            continue
          }
        }
        for (const [hash, input] of inputs) {
          const response = await call(fn.id, {}, `?input=${encodeURIComponent(input)}`)
          const text = answerText(response)
          const kind = new Headers(response.headers).get("x-hamur-fn")
          if (response.status === 200 && kind === "value") {
            const name = `_hamur/fn/${fn.id}/${hash}.json`
            if (await write(name, text, `the answer of ${fn.label} is not written`))
              for (const page of callers.get(hash) ?? []) stored.get(page)?.files.push(name)
          } else {
            log.warn(
              diagnostic(
                "HAMUR_W1209",
                diagnostic("HAMUR_W1209", {
                  fn: fn.label,
                  input,
                  kind: kind ?? "an error",
                  status: response.status,
                }),
              ),
            )
          }
        }
      }
    }
  }

  const concurrency = Math.max(1, options.prerender.concurrency) * prerenderWorkers(options.prerender.workers)
  const bar = checkOnly ? undefined : hamur.progress("Prerendering", seeds.length, "pages")
  let finished = 0
  let active = 0
  const drain = () =>
    new Promise<void>((done, fail) => {
      let failed = false
      const pump = () => {
        if (failed) return
        if (!queue.length && !active) return done()
        while (active < concurrency && queue.length) {
          active++
          visit(queue.shift()!).then(
            () => {
              active--
              bar?.update(Math.min(++finished, seeds.length))
              pump()
            },
            (error: unknown) => {
              failed = true
              fail(error)
            },
          )
        }
      }
      pump()
    })

  const redirectComponent = redirectPageFile(hamur) !== undefined
  const redirected = new Set<string>()
  async function writeRedirects(): Promise<void> {
    for (const [path, { location, status }] of [...redirects].sort(([a], [b]) => (a < b ? -1 : 1))) {
      if (redirected.has(path)) continue
      redirected.add(path)
      const file = htmlFile(path)
      if (pageFiles.has(nameOf(file))) continue
      try {
        const headers = new Headers({ "content-type": "text/html; charset=utf-8", location })
        let body = redirectPage(location)
        if (redirectComponent) {
          const answer = await withoutServerIslands(
            {
              path,
              accept: "text/html",
              anyStatus: true,
              redirectPage: { from: path, to: location, status: status as 301 | 302 | 303 | 307 | 308 },
            },
            path,
          )
          if (!answer) continue
          body = answerText(answer)
          if (!refreshesTo(body, location)) {
            problems.push(`app/redirect must render a meta refresh to ${location} (for ${path})`)
            continue
          }
        }
        if (
          await writePage(
            { path, status, headers, body, links: [], prerenderRoutes: () => {} },
            file,
            `the redirect page of ${path} is not written`,
          )
        ) {
          written.push(path)
          const cacheKey = keys.get(path)
          if (storing && cacheKey !== undefined)
            stored.set(path, { cacheKey, status, files: [nameOf(file)], links: [location] })
        }
      } catch (error) {
        if (error instanceof PrerenderWorkerExit || error instanceof PrerenderStop) throw error
        failures.push(`${path}: ${messageOf(error)}`)
      }
    }
  }

  try {
    do {
      await drain()
      await writeRedirects()
    } while (queue.length)
  } finally {
    bar?.stop()
    await rm(bodyDir, { recursive: true, force: true })
  }

  if (everything && !checkOnly) await writeFunctionAnswers()

  if (middlewareRedirects.size) {
    for (const [path, target] of [...middlewareRedirects].sort(([a], [b]) => (a < b ? -1 : 1))) {
      log.warn(diagnostic("HAMUR_W1210", diagnostic("HAMUR_W1210", { path, target })))
    }
  }

  if (cookiePages.size) {
    for (const path of [...cookiePages].sort()) log.warn(diagnostic("HAMUR_W1211", diagnostic("HAMUR_W1211", { path })))
  }

  const { csp } = options.server
  if (htmlWritten && csp && csp.reportOnly) log.warn(diagnostic("HAMUR_W1212", diagnostic("HAMUR_W1212", {})))

  reportLeftOut()

  if (failures.length) {
    failures.sort()
    const hint = skippable
      ? "\nLeave such paths out with prerender.ignore, or set prerender.failOnError: false to report them as warnings."
      : ""
    const message = diagnostic("HAMUR_W1213", {
      count: failures.length,
      routes: failures.length === 1 ? "route" : "routes",
      failures: failures.map((line) => `  ${line}`).join("\n"),
      hint,
    })
    if (options.prerender.failOnError) throw new Error([message, ...problems].join("\n"))
    log.warn(diagnostic("HAMUR_W1213", message))
  }

  if (everything && !checkOnly) {
    const home = written.includes("/")
      ? undefined
      : await withoutServerIslands({ path: "/", accept: "text/html", anyStatus: true }, "/")
    const index = written.includes("/")
      ? await Bun.file(join(publicDir, "index.html")).text()
      : home
        ? answerText(home)
        : ""
    const shell = shellDocument(
      index,
      options.app.rootId,
      { tag: options.app.rootTag, attrs: options.app.rootAttrs },
      options.app.spaLoader.html ? options.app.spaLoader : undefined,
      options.appId,
    )
    if (shell)
      await write(FALLBACK_FILE, withoutPagePreloads(shell, hamur.manifest), "the generated one is not written")
    for (const status of errorPageStatuses(options.prerender.errorPages, (message) =>
      log.warn(diagnostic("HAMUR_W1214", message)),
    )) {
      const answer = await withoutServerIslands(
        {
          path: "/",
          accept: "text/html",
          anyStatus: true,
          ...(status === 404 ? { notFound: true } : { errorPage: status }),
        },
        `/${status}.html`,
      )
      if (answer) await write(`${status}.html`, answerText(answer), "the generated one is not written")
    }
  }

  if (options.prerender.onMissingId !== "ignore" && !checkOnly) {
    const lines = [
      ...new Set(
        fragments.flatMap(({ from, to, id }) =>
          ids.get(canonical(trimSlash(to)))?.has(id) !== false
            ? []
            : [diagnostic("HAMUR_W1215", { page: from, target: to, id })],
        ),
      ),
    ].sort()
    if (lines.length) {
      if (options.prerender.onMissingId === "fail") problems.push(lines.join("\n"))
      else log.warn(diagnostic("HAMUR_W1215", lines.join("\n")))
    }
  }

  const matched = new Set([...written, ...isrPaths].map((path) => table.match(path)?.chain.at(-1)?.path))
  const skipped = reportUnseen(matched)
  summarize(htmlPaths)
  await server.settle()
  if (problems.length) throw new Error(problems.join("\n"))
  if (storing) {
    try {
      await writePrerenderCache(
        cacheDir,
        { bundle, crawl, pages: Object.fromEntries([...stored].sort(([a], [b]) => (a < b ? -1 : 1))) },
        publicDir,
      )
    } catch (error) {
      log.warn(`prerender.cache: ${relative(options.rootDir, cacheDir)} was not written: ${messageOf(error)}`)
    }
  }
  if (!checkOnly) await writePayloadParts(hamur, payloadFiles.values(), payloadDocuments)
  const empty: string[] = []
  if (!checkOnly)
    for (const [key, name] of payloadFiles)
      if (!rendersLoader(key) && holdsNothing(await Bun.file(join(publicDir, name)).text())) empty.push(key)
  const lookups: string[] = []
  if (!checkOnly && listsEveryPayload(options)) {
    const looksUp = (path: string): boolean => {
      const chain = path.includes("?") ? undefined : table.match(path)?.chain
      return chain !== undefined && !chain.some((entry) => entry.hasLoader)
    }
    for (const [key, name] of payloadFiles)
      if (looksUp(key) && !holdsNothing(await Bun.file(join(publicDir, name)).text())) lookups.push(key)
    // The redirect is the document's, so the file a click finds missing sends it there.
    for (const { path, status } of pages) if (REDIRECT_STATUS.has(status) && looksUp(path)) lookups.push(path)
  }
  if (options.prerender.cache && !checkOnly)
    log.info(`Prerender: ${written.length - reused} rendered, ${reused} reused`)
  // a preset's finalize can move the files below app.baseURL before the --check-links pass
  const writtenDirs = [publicDir, join(publicDir, ...base.split("/").filter(Boolean))]
  const served = runtimeName(options.preset) !== "static"
  const exists: PrerenderRun["exists"] = async (path, { pages = true } = {}) => {
    try {
      if (pages && table.match(path) !== undefined) return true
      if ((pages || served) && getRoutes.match(path) !== undefined) return true
    } catch {}
    const { rule } = rules.match(path)
    if (rule.redirect !== undefined || rule.rewrite !== undefined || rule.proxy !== undefined) return true
    if (options.app.manifest && path === `/${MANIFEST_FILE}`) return true
    if (hasPublicFile(hamur, path)) return true
    for (const dir of writtenDirs) {
      const own = inside(dir, nameOf(path))
      if (own !== undefined && (await isFile(own))) return true
    }
    return false
  }
  return {
    routes: written,
    pages: pages.toSorted((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
    skipped,
    isr: isrPaths.toSorted(),
    payloads: [...payloadFiles.keys()].sort(),
    empty: empty.sort(),
    lookups,
    failed: failedAnswers.toSorted((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
    exists,
  }
}
