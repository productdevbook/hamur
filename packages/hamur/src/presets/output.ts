import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync, type Dirent } from "node:fs"
import { cp, mkdir, readdir, rename, rm, rmdir } from "node:fs/promises"
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from "node:path"
import hamurPackage from "../../package.json" with { type: "json" }
import { wranglerConfigPath } from "../dev/bindings.ts"
import type { HamurContext } from "../build/context.ts"
import { doorTable, serverExports } from "../build/functions.ts"
import { jsxOf, mask, parseImports } from "../build/source-scan.ts"
import { scheduledTaskTable } from "../build/tasks.ts"
import { parseCron } from "../server/cron.ts"
import { hasCopiedServerAssets } from "../build/server-assets.ts"
import { assetsPath } from "../build/shared.ts"
import { resolveSourcemap } from "../build/sourcemap.ts"
import { platformQueue, queueBinding } from "../build/tasks.ts"
import { buildLogger } from "../log/index.ts"
import { checkPlatformServed, rateLimitInMemory, warnPlatformLimits } from "./access-rules.ts"
import { runtimeName } from "./index.ts"
import { sourceMapLimitWarning } from "./source-map-limit.ts"
import { SOCKET_BINDING, SOCKET_CLASS, SOCKET_MIGRATION } from "./cloudflare.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import { shownPath } from "../config/errors.ts"
import { diagnostic, DiagnosticError } from "../shared/diagnostics.ts"
import { redirectEntries, redirectsFile } from "../config/redirects.ts"
import {
  everyRouteRule,
  fillTarget,
  hasConstraint,
  routeRuleKeys,
  ruleSegments,
  sortRouteRules,
  splitRuleKey,
  type Condition,
  type RouteRule,
  type RuleEntry,
  type RuleSegment,
} from "../shared/route-rules.ts"
import { routeOfFile } from "../shared/static.ts"
import { assertWildcardHost, redirectTarget, rewriteTarget, slashForm } from "../shared/url.ts"
import { cspHeaderName, headerOnlyPolicy, reportingEndpoints } from "../runtime/csp.ts"
import { vercelIsrRoutes, writeVercelIsr } from "./vercel-isr.ts"
import { vercelProxyRoutes } from "./vercel-proxy.ts"
import { pagesRoutes, publicExclusions } from "./pages-routes.ts"
import type { RouteRecord } from "../scan/types.ts"
import { builtInName } from "../storage/built-in.ts"
import type { ResolvedConfig } from "../config/types.ts"

/** Workers compatibility date written to `wrangler.json`; raised by hand when the runtime needs a newer one. */
export const COMPATIBILITY_DATE = "2026-09-01"

/** A platform project name from the app's `package.json` name: lowercase letters, digits and `-`. */
export async function projectName(hamur: HamurContext): Promise<string> {
  const pkg = await Bun.file(join(hamur.options.rootDir, "package.json"))
    .json()
    .catch(() => ({}))
  const raw = typeof pkg?.name === "string" ? pkg.name : ""
  const name = raw
    .replace(/^@[^/]*\//, "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
  return name || "hamur-app"
}

export const WRANGLER_DEPLOY = "wrangler deploy --config .output/wrangler.json"
/** The app's `wrangler.json`, `wrangler.jsonc` or `wrangler.toml`, `{}` when it has none. */
export function appWranglerConfig(rootDir: string): Record<string, unknown> {
  const file = wranglerConfigPath(rootDir)
  if (!file) return {}
  const name = basename(file)
  let value: unknown
  try {
    const text = readFileSync(file, "utf8")
    value = name.endsWith(".toml") ? Bun.TOML.parse(text) : Bun.JSONC.parse(text)
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1180",
      `Cannot parse ${name}: ${error instanceof Error ? error.message : String(error)}`,
    )
  }
  if (typeof value !== "object" || value === null || Array.isArray(value))
    throw new DiagnosticError(
      "HAMUR_E1181",
      `${name} must contain a ${name.endsWith(".toml") ? "table" : "JSON object"}`,
    )
  return value as Record<string, unknown>
}

export function selectEnvironment(own: Record<string, unknown>, name: string | undefined): Record<string, unknown> {
  if (name === undefined) return own
  const { env, ...top } = own
  const envs = typeof env === "object" && env !== null && !Array.isArray(env) ? (env as Record<string, unknown>) : {}
  const chosen = envs[name]
  if (!Object.hasOwn(envs, name) || typeof chosen !== "object" || chosen === null || Array.isArray(chosen)) {
    throw new DiagnosticError(
      "HAMUR_E1182",
      `cloudflare.env ${JSON.stringify(name)} is not in wrangler.json (envs: ${Object.keys(envs).sort().join(", ") || "none"})`,
    )
  }
  return { ...top, ...(chosen as Record<string, unknown>) }
}

/** The keys of the wrangler config that name a path, which wrangler resolves against the folder of the config file. */
const CONFIG_PATHS = [
  ["main"],
  ["base_dir"],
  ["tsconfig"],
  ["build", "cwd"],
  ["build", "watch_dir"],
  ["site", "bucket"],
  ["site", "entry-point"],
  ["assets", "directory"],
]
/** The tables whose every value is such a path. */
const CONFIG_PATH_TABLES = ["text_blobs", "data_blobs", "wasm_modules"]

/**
 * `own` with every relative path that wrangler resolves against its config file rewritten to resolve from `.output/wrangler.json`:
 * `main`, `base_dir`, `tsconfig`, `build.cwd`, `build.watch_dir`, `site`, `assets.directory`, the legacy `text_blobs`, `data_blobs` and
 * `wasm_modules`, a database's `migrations_dir` and `migrations_pattern`, and a container's Dockerfile and build context. An absolute
 * path, and a container image that is not a file, stay as they are.
 */
export function relocateWranglerPaths(hamur: HamurContext, own: Record<string, unknown>): Record<string, unknown> {
  const { rootDir, outputDir } = hamur.options
  const move = (value: unknown): unknown =>
    typeof value === "string" && !isAbsolute(value)
      ? relative(outputDir, resolve(rootDir, value)).split(sep).join("/")
      : Array.isArray(value)
        ? value.map(move)
        : value
  const moveFile = (value: unknown): unknown =>
    typeof value === "string" && existsSync(resolve(rootDir, value)) ? move(value) : value
  const at = (node: unknown, path: string[], to: (value: unknown) => unknown = move): unknown => {
    const [key, ...rest] = path
    if (!isRecord(node) || !Object.hasOwn(node, key!)) return node
    return { ...node, [key!]: rest.length ? at(node[key!], rest, to) : to(node[key!]) }
  }
  const moveTable = (value: unknown): unknown =>
    isRecord(value) ? Object.fromEntries(Object.entries(value).map(([name, path]) => [name, move(path)])) : value
  const each = (value: unknown, one: (item: unknown) => unknown): unknown =>
    Array.isArray(value) ? value.map(one) : value
  let config: unknown = { ...own }
  for (const path of CONFIG_PATHS) config = at(config, path)
  for (const key of CONFIG_PATH_TABLES) config = at(config, [key], moveTable)
  config = at(config, ["d1_databases"], (list) =>
    each(list, (entry) => at(at(entry, ["migrations_dir"]), ["migrations_pattern"])),
  )
  const moveImages = (images: unknown): unknown =>
    isRecord(images)
      ? Object.fromEntries(
          Object.entries(images).map(([name, image]) => [
            name,
            at(at(image, ["dockerfile"], moveFile), ["build_context"], moveFile),
          ]),
        )
      : images
  return at(config, ["containers"], (list) =>
    each(list, (container) =>
      at(at(at(container, ["image"], moveFile), ["image_build_context"], moveFile), ["images"], moveImages),
    ),
  ) as Record<string, unknown>
}

export function compatibilityDate(own: Record<string, unknown>): string {
  const given = own.compatibility_date
  if (given === undefined) return COMPATIBILITY_DATE
  if (typeof given !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(given))
    throw new Error(`compatibility_date ${JSON.stringify(given)} in wrangler.json is not a YYYY-MM-DD date`)
  if (given >= COMPATIBILITY_DATE) return given
  buildLogger("hamur").warn(
    diagnostic(
      "HAMUR_W2058",
      `compatibility_date ${given} is older than Hamur's minimum ${COMPATIBILITY_DATE}; using ${COMPATIBILITY_DATE}`,
    ),
  )
  return COMPATIBILITY_DATE
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

/** The top-level key of the wrangler config that already names `name` as a binding (`binding`, a durable object's `name`, a `vars` key, the preset's `ASSETS`). */
function bindingKey(own: Record<string, unknown>, name: string): string | undefined {
  if (name === "ASSETS") return "assets"
  const names = (value: unknown, inDurableObjects: boolean): boolean => {
    if (Array.isArray(value)) return value.some((item) => names(item, inDurableObjects))
    if (!isRecord(value)) return false
    if (value.binding === name || (inDurableObjects && value.name === name)) return true
    return Object.values(value).some((item) => names(item, inDurableObjects))
  }
  for (const [key, value] of Object.entries(own)) {
    if (key === "env" || key === "assets") continue
    if (key === "vars" ? isRecord(value) && Object.hasOwn(value, name) : names(value, key === "durable_objects"))
      return key
  }
  return undefined
}

/** `queues.producers` gains `{ binding, queue: name }` of `tasks.queue` unless the app's wrangler config declares that binding (for the same queue, else the build fails), and `queues.consumers` gains `{ queue: name }` unless it lists that queue. */
function taskQueue(
  own: Record<string, unknown>,
  queue: { name: string; binding?: string } | undefined,
): { queues?: Record<string, unknown> } {
  if (!queue) return {}
  const queues = isRecord(own.queues) ? own.queues : {}
  const producers = Array.isArray(queues.producers) ? queues.producers : []
  const consumers = Array.isArray(queues.consumers) ? queues.consumers : []
  const binding = queueBinding(queue)
  const declared = producers.find((producer) => isRecord(producer) && producer.binding === binding) as
    Record<string, unknown> | undefined
  const produced = declared !== undefined
  if (declared && declared.queue !== queue.name) {
    throw new Error(
      `tasks.queue.name is ${JSON.stringify(queue.name)}, but the app's wrangler config sends the ${binding} producer to queue ${JSON.stringify(declared.queue)}; set tasks.queue.name to the same queue, or remove that producer`,
    )
  }
  if (!produced) {
    const taken = bindingKey(own, binding)
    if (taken)
      throw new Error(
        `tasks.queue.binding ${JSON.stringify(binding)} is already the ${taken} binding of the app's wrangler config; set tasks.queue.binding to another name`,
      )
  }
  const consumed = consumers.some((consumer) => isRecord(consumer) && consumer.queue === queue.name)
  return {
    queues: {
      ...queues,
      producers: produced ? producers : [...producers, { binding, queue: queue.name }],
      consumers: consumed ? consumers : [...consumers, { queue: queue.name }],
    },
  }
}

/** The binding of a Durable Object class, its name in upper snake case: `ChatRoom` is `CHAT_ROOM`, `HTTPCache` is `HTTP_CACHE`. */
export function durableBinding(name: string): string {
  return name
    .replace(/([a-z\d])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toUpperCase()
}

const listed = (value: unknown, name: string) => Array.isArray(value) && value.includes(name)
const movedTo = (value: unknown, name: string) =>
  Array.isArray(value) && value.some((item) => isRecord(item) && item.to === name)

/** Whether a migration of the app's wrangler config creates, renames or transfers a class to `name`. */
function migrates(own: Record<string, unknown>, name: string): boolean {
  const migrations = Array.isArray(own.migrations) ? own.migrations : []
  return migrations.some(
    (entry) =>
      isRecord(entry) &&
      (listed(entry.new_sqlite_classes, name) ||
        listed(entry.new_classes, name) ||
        movedTo(entry.renamed_classes, name) ||
        movedTo(entry.transferred_classes, name)),
  )
}

/** `durable_objects.bindings` gains a binding for each Durable Object class of `exports` the app's config does not bind; the app's config must migrate each, as Hamur writes no migration. */
export function durableObjects(
  own: Record<string, unknown>,
  classes: string[],
): { durable_objects?: Record<string, unknown> } {
  const section = isRecord(own.durable_objects) ? own.durable_objects : {}
  const bindings = Array.isArray(section.bindings) ? section.bindings : []
  const added: Array<{ name: string; class_name: string }> = []
  for (const name of classes) {
    const bound = bindings.some(
      (entry) => isRecord(entry) && entry.class_name === name && entry.script_name === undefined,
    )
    const binding = durableBinding(name)
    if (!bound && (bindingKey(own, binding) || added.some((entry) => entry.name === binding))) {
      throw new Error(
        `defineServer exports ${JSON.stringify(name)} needs the binding ${binding}, which the app's wrangler config uses for another binding; bind the class in durable_objects yourself`,
      )
    }
    if (!migrates(own, name)) {
      throw new Error(
        `defineServer exports ${JSON.stringify(name)} is a Durable Object with no migration in the app's wrangler config; add { "tag": "<tag>", "new_sqlite_classes": [${JSON.stringify(name)}] } to migrations`,
      )
    }
    if (!bound) added.push({ name: binding, class_name: name })
  }
  return added.length ? { durable_objects: { ...section, bindings: [...bindings, ...added] } } : {}
}

const SCRIPT = /\.(?:[cm]?[jt]s|[jt]sx)$/

const TOPIC_READERS = ["subscribe", "presence"]

/** Whether a file in the server dirs of the app or its layers imports `subscribe` or `presence` of `hamur/server`, whose readers and lists on `"durable"` are in the `HamurWebSocket` object. */
function readsTopics(options: ResolvedConfig): boolean {
  for (const dir of new Set([options.serverDir, ...options.layers.map((layer) => layer.serverDir)])) {
    let entries: Dirent[]
    try {
      entries = readdirSync(dir, { recursive: true, withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (!entry.isFile() || !SCRIPT.test(entry.name)) continue
      const file = join(entry.parentPath, entry.name)
      if (relative(dir, file).split(sep).includes("node_modules")) continue
      const source = readFileSync(file, "utf8")
      if (!TOPIC_READERS.some((name) => source.includes(name))) continue
      const masked = mask(source, { jsx: jsxOf(file) })
      const imported = parseImports(source, masked).some(
        (statement) =>
          statement.specifier === "hamur/server" &&
          !statement.typeOnly &&
          statement.bindings.some(
            (binding) =>
              !binding.typeOnly &&
              TOPIC_READERS.some(
                (name) =>
                  binding.imported === name ||
                  (binding.kind === "namespace" && masked.includes(`${binding.local}.${name}`)),
              ),
          ),
      )
      if (imported) return true
    }
  }
  return false
}

/** Workerd aborts `request.signal` when the client goes only under this flag, which no compatibility date turns on, so without it a live handler's reader or member leaves only once the stream's heartbeat write fails. */
const REQUEST_SIGNAL_FLAG = "enable_request_signal"

/** The flags the build adds to the app's own: `nodejs_compat`, and the request signal for a `"durable"` app that reads topics or member lists unless the app disabled it. */
function compatibilityFlags(hamur: Pick<HamurContext, "options">, own: string[]): string[] {
  const signal =
    hamur.options.cloudflare.websocket !== "worker" &&
    !own.includes("disable_request_signal") &&
    readsTopics(hamur.options)
  return [...new Set(["nodejs_compat", ...(signal ? [REQUEST_SIGNAL_FLAG] : []), ...own])]
}

/** A cloudflare build in `"durable"` mode with a socket route, `server.syncedState` or a server file that imports `subscribe` or `presence` exports `HamurWebSocket` and binds it. */
export function usesSocketObject(hamur: Pick<HamurContext, "options" | "serverRoutes">): boolean {
  return (
    hamur.options.preset === "cloudflare" &&
    hamur.options.cloudflare.websocket !== "worker" &&
    (Boolean(hamur.options.server?.syncedState) ||
      hamur.serverRoutes.some((route) => route.fn?.websocket) ||
      readsTopics(hamur.options))
  )
}

/**
 * `durable_objects.bindings` gains `HAMUR_WS` after the app's own entries unless the app binds it to `HamurWebSocket`;
 * `migrations` gets `hamur-ws-v1` only when the app's config has none, since an entry placed among the app's could be left unapplied.
 */
export function socketObjectConfig(own: Record<string, unknown>): {
  durable_objects: Record<string, unknown>
  migrations?: unknown[]
} {
  const section = isRecord(own.durable_objects) ? own.durable_objects : {}
  const bindings = Array.isArray(section.bindings) ? section.bindings : []
  const bound = bindings.some(
    (entry) =>
      isRecord(entry) &&
      entry.name === SOCKET_BINDING &&
      entry.class_name === SOCKET_CLASS &&
      entry.script_name === undefined,
  )
  if (!bound && bindingKey(own, SOCKET_BINDING))
    throw new Error(
      `the binding ${SOCKET_BINDING} of the ${SOCKET_CLASS} object is taken by the app's wrangler config; rename the app's binding`,
    )
  const durable_objects = {
    ...section,
    bindings: bound ? bindings : [...bindings, { name: SOCKET_BINDING, class_name: SOCKET_CLASS }],
  }
  if (own.migrations === undefined || (Array.isArray(own.migrations) && !own.migrations.length))
    return { durable_objects, migrations: [{ tag: SOCKET_MIGRATION, new_sqlite_classes: [SOCKET_CLASS] }] }
  if (!migrates(own, SOCKET_CLASS)) {
    throw new Error(
      `the ${SOCKET_CLASS} object has no migration in the app's wrangler config, which declares its own; add { "tag": "${SOCKET_MIGRATION}", "new_sqlite_classes": ["${SOCKET_CLASS}"] } to migrations in its deploy order`,
    )
  }
  return { durable_objects }
}

const STORAGE_RESOURCES = {
  "cloudflare-kv": { key: "kv_namespaces", entry: (binding: string, id: string) => ({ binding, id }) },
  "cloudflare-r2": { key: "r2_buckets", entry: (binding: string, bucket_name: string) => ({ binding, bucket_name }) },
} as const

/** True when the app's wrangler config (the `cloudflare.env` environment) has a `kv_namespaces` entry with `binding`. */
export function declaresKvNamespace(hamur: HamurContext, binding: string): boolean {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  return (
    Array.isArray(own.kv_namespaces) && own.kv_namespaces.some((entry) => isRecord(entry) && entry.binding === binding)
  )
}

/** `kv_namespaces` and `r2_buckets` entries for the bindings of the storage mounts on `cloudflare-kv` and `cloudflare-r2`; the app's entry wins, and one warning names a binding with no id and no entry. */
function storageResources(hamur: HamurContext, own: Record<string, unknown>): Record<string, unknown[]> {
  const added: Record<string, unknown[]> = {}
  const seen = new Set<string>()
  for (const [mount, config] of Object.entries(hamur.options.storage)) {
    const driver = builtInName(config) ?? ""
    const resource = Object.hasOwn(STORAGE_RESOURCES, driver)
      ? STORAGE_RESOURCES[driver as keyof typeof STORAGE_RESOURCES]
      : undefined
    const binding = isPlainObject(config.options) ? config.options.binding : undefined
    if (!resource || typeof binding !== "string" || !binding || seen.has(binding) || bindingKey(own, binding)) continue
    seen.add(binding)
    const variable = `HAMUR_CF_${binding.toUpperCase().replace(/[^A-Z0-9_]/g, "_")}_ID`
    const id = hamur.options.cloudflare.bindings?.[binding]?.id || process.env[variable]
    if (id) {
      const existing = Array.isArray(own[resource.key]) ? (own[resource.key] as unknown[]) : []
      added[resource.key] = [...(added[resource.key] ?? existing), resource.entry(binding, id)]
    } else {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2059",
          `storage mount ${JSON.stringify(mount)} uses the ${driver} binding ${JSON.stringify(binding)}, which has no id and is not in the app's wrangler config; set cloudflare.bindings.${binding}.id or env ${variable}, or add a ${resource.key} entry with binding ${JSON.stringify(binding)}`,
        ),
      )
    }
  }
  return added
}

/** `triggers.crons` gains the Cloudflare form of each `scheduledTasks` expression after the app's own, deduplicated. */
function cronTriggers(hamur: HamurContext, own: Record<string, unknown>): { triggers?: Record<string, unknown> } {
  const forms = scheduledTaskTable(hamur).map((entry) => parseCron(entry.cron).cloudflare)
  if (!forms.length) return {}
  const triggers = isRecord(own.triggers) ? own.triggers : {}
  const crons = Array.isArray(triggers.crons) ? triggers.crons : []
  return { triggers: { ...triggers, crons: [...new Set([...crons, ...forms])] } }
}

/** `.output/server/bundles.json`, the page pattern to branch table; empty when the build made no branch. */
export async function serverBranches(hamur: HamurContext): Promise<Record<string, string>> {
  const file = Bun.file(join(hamur.options.outputDir, "server/bundles.json"))
  return (await file.exists()) ? ((await file.json()) as Record<string, string>) : {}
}

/** A page pattern as the patterns a platform routes: `:id` stays, `**:rest` is `**`, an optional last param adds the shorter path; a segment that mixes text and a param has none, so that page stays with the main function. */
export function branchPatterns(path: string): string[] {
  const patterns: string[] = []
  let prefix = ""
  const segments = path.split("/").filter(Boolean)
  for (const [index, segment] of segments.entries()) {
    const last = index === segments.length - 1
    if (segment.startsWith("**:")) return last ? [`${prefix}/**`] : []
    if (segment.startsWith(":") && segment.endsWith("?") && last) patterns.push(prefix || "/")
    else if (/[:?*]/.test(segment.replace(/^:/, ""))) return []
    prefix += `/${segment.startsWith(":") ? segment.replace(/\?$/, "") : segment}`
  }
  return [...patterns, prefix || "/"]
}

/** Each branch with the patterns of its pages. */
export function branchRoutes(table: Record<string, string>): Map<string, string[]> {
  const routes = new Map<string, string[]>()
  for (const [path, id] of Object.entries(table)) {
    const patterns = branchPatterns(path)
    if (patterns.length) routes.set(id, [...(routes.get(id) ?? []), ...patterns])
  }
  return routes
}

/** Cloudflare allows at most this many `assets.run_worker_first` entries. */
const WORKER_FIRST_LIMIT = 100
/** The longest entry Cloudflare takes. */
const WORKER_FIRST_LENGTH = 100

/**
 * A route rule pattern as Cloudflare `run_worker_first` patterns, where `*` also matches `/`; an exact path also as its `/`, `.html` and
 * `/index.html` names, so every `html_handling` mode reaches the worker, each static segment raw, as browsers send it and as Cloudflare
 * writes it. With `files`, for an access rule, an exact path also covers every other file that stands for it (`routeOfFile`): `"names"`
 * lists them, `"globs"` covers them with fewer patterns, which match other files too.
 */
export function workerFirstPatterns(pattern: string, baseURL: string, files?: "globs" | "names"): string[] {
  const patterns = new Set<string>()
  const segments = ruleSegments(pattern)
  for (const encode of [String, encodeURI, encodeURIComponent]) {
    let path = baseURL.replace(/\/+$/, "")
    const exact: string[] = []
    let rest = false
    for (const segment of segments) {
      if (segment.kind === "rest") {
        rest = true
        break
      }
      if (segment.kind === "optional") exact.push(path)
      path += segment.kind === "static" ? `/${encode(segment.text)}` : "/*"
    }
    for (const one of rest ? [path] : [...exact, path]) {
      patterns.add(one || "/")
      if (one.endsWith("*")) continue
      if (files === "names") {
        const named = one ? ["", ".html"] : []
        const below = rest ? [] : ["/index.html", "/_payload.json", "/_search/*/_payload.json"]
        for (const name of [...named, ...below])
          for (const suffix of ["", ".br", ".gz", ".zst"]) if (name || suffix) patterns.add(`${one}${name}${suffix}`)
        if (!rest) patterns.add(`${one}/`).add(`${one}/index`)
        continue
      }
      if (one) patterns.add(`${one}${files ? ".*" : ".html"}`)
      if (rest) continue
      patterns.add(`${one}/`)
      patterns.add(`${one}/index${files ? "*" : ".html"}`)
      if (files) patterns.add(`${one}/_payload.json*`).add(`${one}/_search/*/_payload.json*`)
    }
    if (rest) patterns.add(`${path}/*`)
  }
  if (!files) return [...patterns]
  const last = segments.at(-1)
  // `/docs/:name(.*\.html)` names the file that answers `/docs`
  const home =
    last?.kind === "one" && last.test?.test("index.html") && !last.test.test("index")
      ? pattern.slice(0, pattern.lastIndexOf("/:")) || "/"
      : undefined
  for (const route of [routeOfFile(pattern), home])
    if (route) for (const one of workerFirstPatterns(route, baseURL, files)) patterns.add(one)
  return [...patterns]
}

/** Whether some path matches both globs, `*` standing for any characters. */
export function globsIntersect(a: string, b: string): boolean {
  const seen = new Map<number, boolean>()
  const go = (i: number, j: number): boolean => {
    const key = i * (b.length + 1) + j
    const known = seen.get(key)
    if (known !== undefined) return known
    let found: boolean
    if (i === a.length && j === b.length) found = true
    else if (a[i] === "*") found = go(i + 1, j) || (j < b.length && go(i, j + 1))
    else if (b[j] === "*") found = go(i, j + 1) || (i < a.length && go(i + 1, j))
    else found = i < a.length && j < b.length && a[i] === b[j] && go(i + 1, j + 1)
    seen.set(key, found)
    return found
  }
  return go(0, 0)
}

function ownRuleFile(hamur: HamurContext, name: "headers" | "redirects"): string {
  try {
    return readFileSync(join(hamur.options.publicDir, `_${name}`), "utf8")
  } catch (error) {
    if (["ENOENT", "ENOTDIR", "EISDIR"].includes((error as NodeJS.ErrnoException).code ?? "")) return ""
    throw error
  }
}

/** Whether the rule lines plus the app's own `_headers` or `_redirects` pass Cloudflare's limits, past which it drops rules. */
function ruleFilesOverflow(hamur: HamurContext): { headers: boolean; redirects: boolean } {
  const entries = routeRuleKeys(hamur.routeRules).flatMap(({ entries }) => entries)
  if (!entries.some((entry) => entry.headers || entry.noindex || entry.redirect))
    return { headers: false, redirects: false }
  const files = ruleFiles(hamur)
  const warnings = ruleFileWarnings({
    headers: `${ownRuleFile(hamur, "headers")}\n${files.headers}`,
    redirects: `${ownRuleFile(hamur, "redirects")}\n${files.redirects}`,
  })
  return {
    headers: warnings.some((text) => text.startsWith("_headers")),
    redirects: warnings.some((text) => text.startsWith("_redirects")),
  }
}

/** `assets.run_worker_first` from the route rules the assets binding would answer around, `cloudflare.runWorkerFirst` and the app's own entries; `true`, or more than 100 entries, is `true`. `needed`: the paths no exception may leave out. */
export function runWorkerFirst(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { value: string[] | true; needed: string[] | true; warnings: string[] } {
  const configured = hamur.options.cloudflare.runWorkerFirst
  const given = isRecord(own.assets) ? own.assets.run_worker_first : undefined
  if (configured === true || given === true) return { value: true, needed: true, warnings: [] }
  const overflow = ruleFilesOverflow(hamur)
  const securityHeaders = hamur.options.server.securityHeaders
  const patterns = new Set<string>()
  const needed: Array<{
    pattern: string
    paths: string[]
    guards: Array<"basicAuth" | "ipRestriction">
    others: string[]
  }> = []
  const lifts: Array<{ kind: "basicAuth" | "ipRestriction"; paths: string[] }> = []
  for (const { pattern, entries } of routeRuleKeys(hamur.routeRules)) {
    const guarded = entries.some((entry) => entry.basicAuth || entry.ipRestriction)
    const { baseURL } = hamur.options.app
    const paths = workerFirstPatterns(pattern, baseURL, guarded ? "names" : undefined)
    for (const kind of ["basicAuth", "ipRestriction"] as const)
      if (entries.some((entry) => entry[kind] === false)) lifts.push({ kind, paths })
    const guards = (["basicAuth", "ipRestriction"] as const).filter((kind) => entries.some((entry) => entry[kind]))
    const others = ["cors", "proxy"].filter((kind) => entries.some((entry) => entry[kind as "cors" | "proxy"]))
    if (overflow.headers && entries.some((entry) => entry.headers || entry.noindex)) others.push("headers")
    if (overflow.redirects && entries.some((entry) => entry.redirect)) others.push("redirect")
    if (
      entries.some((entry) =>
        Object.entries(entry.headers ?? {}).some(
          ([name, value]) => value === false && !Object.hasOwn(securityHeaders, name.toLowerCase()),
        ),
      )
    )
      others.push("headers")
    if (!guards.length && !others.length) continue
    needed.push({ pattern, paths, guards, others: [...new Set(others)] })
    for (const path of guarded ? workerFirstPatterns(pattern, baseURL, "globs") : paths)
      patterns.add(path.length > WORKER_FIRST_LENGTH ? `${path.slice(0, WORKER_FIRST_LENGTH - 1)}*` : path)
  }
  const written: Array<[string, string]> = [
    ...(configured ?? []).map((path): [string, string] => [path, "cloudflare.runWorkerFirst"]),
    ...(Array.isArray(given) ? given.filter((item): item is string => typeof item === "string") : []).map(
      (path): [string, string] => [path, "assets.run_worker_first"],
    ),
  ]
  const warnings: string[] = []
  for (const [path, source] of written) {
    patterns.add(path)
    if (!path.startsWith("!")) continue
    const negation = path.slice(1)
    for (const { pattern, paths, guards, others } of needed) {
      if (!paths.some((one) => globsIntersect(one, negation))) continue
      const lifted = (kind: "basicAuth" | "ipRestriction") =>
        lifts.some((lift) => lift.kind === kind && lift.paths.some((one) => globsIntersect(one, negation)))
      const open = guards.filter((kind) => !lifted(kind))
      if (open.length) {
        throw new Error(
          `${source} pattern ${JSON.stringify(path)} excludes paths that route rule ${JSON.stringify(pattern)} protects with ${open.join(" and ")}, which Cloudflare would then serve without the worker; narrow the pattern, or set ${open[0]}: false on that path`,
        )
      }
      if (others.length)
        warnings.push(
          `${source} pattern ${JSON.stringify(path)} excludes paths that route rule ${JSON.stringify(pattern)} needs the worker for (${others.join(", ")}); Cloudflare serves them from the assets without it`,
        )
    }
  }
  // wrangler refuses a list in which one entry covers another
  for (const path of patterns)
    if (path.endsWith("*"))
      for (const other of patterns) if (other !== path && other.startsWith(path.slice(0, -1))) patterns.delete(other)
  const paths = [...needed.flatMap((entry) => entry.paths), ...written.map(([path]) => path)]
  if (patterns.size > WORKER_FIRST_LIMIT) {
    return {
      value: true,
      needed: paths,
      warnings: [
        ...warnings,
        `run_worker_first needs ${patterns.size} patterns, past Cloudflare's ${WORKER_FIRST_LIMIT}; using true: every request runs the worker`,
      ],
    }
  }
  return { value: [...patterns], needed: paths, warnings }
}

/** Whether the cloudflare entry takes public files from `env.ASSETS.fetch`, because `run_worker_first` sends requests for them to the worker. */
export function usesAssetsBinding(hamur: HamurContext): boolean {
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const { value } = runWorkerFirst(hamur, own)
  return value === true || value.length > 0
}

/** Cloudflare's `assets.html_handling` that serves a prerendered page at the form `app.trailingSlash` links to. */
export function htmlHandling(
  trailingSlash: ResolvedConfig["app"]["trailingSlash"],
): "drop-trailing-slash" | "force-trailing-slash" {
  return trailingSlash === "always" ? "force-trailing-slash" : "drop-trailing-slash"
}

/** The warning for an app's own `assets.html_handling` that redirects the link or serves no file at it; none for the derived value, nor for `auto-trailing-slash` over `file` pages. */
function keptHtmlHandling(hamur: HamurContext, given: unknown): string | undefined {
  const { trailingSlash } = hamur.options.app
  const derived = htmlHandling(trailingSlash)
  if (typeof given !== "string" || given === derived) return undefined
  const always = trailingSlash === "always"
  const effects: Record<string, string | undefined> = {
    "auto-trailing-slash":
      always || hamur.options.prerender.format === "file" ? undefined : "redirect /about to /about/ (307)",
    "force-trailing-slash": "redirect /about to /about/ (307)",
    "drop-trailing-slash": "redirect /about/ to /about (307)",
    none: "serve no file at /about",
  }
  const effect = Object.hasOwn(effects, given) ? effects[given] : undefined
  if (effect === undefined) return undefined
  return `assets.html_handling ${JSON.stringify(given)} in the app's wrangler config makes Cloudflare ${effect}, while app.trailingSlash ${JSON.stringify(trailingSlash)} links to ${always ? "/about/" : "/about"}; the preset would write ${JSON.stringify(derived)}, so remove the key to get it`
}

/** Takes `assets.base_path` out of `given` when the output already has the files below `app.baseURL`, and says so. */
function dropBasePath(hamur: HamurContext, given: Record<string, unknown>): string[] {
  const { baseURL } = hamur.options.app
  if (baseURL === "/" || given.base_path === undefined) return []
  const path = JSON.stringify(given.base_path)
  delete given.base_path
  return [
    `assets.base_path ${path} is left out: the public files are already below app.baseURL ${JSON.stringify(baseURL)}`,
  ]
}

/** The `assets` key of the `cloudflare-static` `.output/wrangler.json`: the derived `html_handling` and `404-page` under the app's keys, `directory` always `"public"`; no `binding` and no `run_worker_first`, since nothing runs. */
export function cloudflareStaticAssets(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { assets: Record<string, unknown>; warnings: string[] } {
  const given = { ...(isRecord(own.assets) ? own.assets : {}) }
  delete given.binding
  delete given.run_worker_first
  const warnings = dropBasePath(hamur, given)
  const handling = keptHtmlHandling(hamur, given.html_handling)
  if (handling) warnings.push(handling)
  if (given.directory !== undefined && given.directory !== "public")
    warnings.push(
      `assets.directory ${JSON.stringify(given.directory)} in the app's wrangler config is replaced by "public"`,
    )
  return {
    assets: {
      html_handling: htmlHandling(hamur.options.app.trailingSlash),
      not_found_handling: "404-page",
      ...given,
      directory: "public",
    },
    warnings,
  }
}

/** The `assets` key of `.output/wrangler.json`: the app's keys under the preset's, `not_found_handling` always `"none"`, and `run_worker_first`. */
function cloudflareAssets(
  hamur: HamurContext,
  own: Record<string, unknown>,
): { assets: Record<string, unknown>; warnings: string[] } {
  const given = { ...(isRecord(own.assets) ? own.assets : {}) }
  const { value, warnings: workerWarnings } = runWorkerFirst(hamur, own)
  const warnings = [
    ...workerWarnings.map((warning) => diagnostic("HAMUR_W2061", warning)),
    ...dropBasePath(hamur, given).map((warning) => diagnostic("HAMUR_W2060", warning)),
  ]
  const handling = given.not_found_handling
  if (handling !== undefined && handling !== "none")
    warnings.push(
      diagnostic(
        "HAMUR_W2060",
        `assets.not_found_handling ${JSON.stringify(handling)} is replaced by "none": Hamur answers a miss itself`,
      ),
    )
  return {
    assets: {
      html_handling: htmlHandling(hamur.options.app.trailingSlash),
      ...given,
      ...(value === true || value.length ? { run_worker_first: value } : {}),
      not_found_handling: "none",
      directory: "public",
      binding: "ASSETS",
    },
    warnings,
  }
}

/** What Cloudflare reads at the root of the public files and never serves. */
const PAGES_META = new Set(["_routes.json", "_headers", "_redirects"])

/** The folder for `app.baseURL` in a directory whose files a platform serves at their path there. */
const belowBase = (dir: string, baseURL: string): string => join(dir, ...baseURL.split("/").map(decodeURIComponent))

/** Copies `.output/public/` to `dir` below `app.baseURL`; what the platform reads stays at the root of `dir`. */
export async function copyPublicBelowBase(hamur: HamurContext, dir: string): Promise<void> {
  const below = belowBase(dir, hamur.options.app.baseURL)
  await cp(join(hamur.options.outputDir, "public"), below, { recursive: true })
  if (below === dir) return
  for (const name of ["_headers", "_redirects"])
    if (existsSync(join(below, name))) await rename(join(below, name), join(dir, name))
  // without a function, the platform answers a miss with it
  if (runtimeName(hamur.options.preset) === "static" && existsSync(join(below, "404.html")))
    await cp(join(below, "404.html"), join(dir, "404.html"))
}

const CLOUDFLARE_PRESETS = new Set(["cloudflare", "cloudflare-pages", "cloudflare-pages-static", "cloudflare-static"])

/** The folder in which a finished build has the files of `app.baseURL`. */
export const builtPublicDir = (
  preset: string,
  { app, outputDir }: Pick<ResolvedConfig, "app" | "outputDir">,
): string =>
  CLOUDFLARE_PRESETS.has(preset) ? belowBase(join(outputDir, "public"), app.baseURL) : join(outputDir, "public")

/** Moves the files of `.output/public/` below `app.baseURL`, since Cloudflare serves a file at its path in that directory. */
export async function movePublicBelowBase(hamur: HamurContext): Promise<void> {
  const { app, outputDir } = hamur.options
  const publicDir = join(outputDir, "public")
  const below = belowBase(publicDir, app.baseURL)
  if (below === publicDir) return
  const held = join(outputDir, "public-moving")
  await rm(held, { recursive: true, force: true })
  await rename(publicDir, held)
  await mkdir(dirname(below), { recursive: true })
  await rename(held, below)
  for (const name of [...PAGES_META, "_worker.js"])
    if (existsSync(join(below, name))) await rename(join(below, name), join(publicDir, name))
}

/**
 * Adds the `_redirects` line that answers a prerendered home page at `/app/`: `drop-trailing-slash` would redirect it to `/app`,
 * which is outside the cookies and the service worker of `/app/`. A line that already decides the home page stays alone.
 */
export async function keepHomeSlash(hamur: HamurContext, handling: unknown): Promise<void> {
  const home = hamur.options.app.baseURL
  const publicDir = join(hamur.options.outputDir, "public")
  if (home === "/" || handling !== "drop-trailing-slash") return
  if (!existsSync(join(publicDir, decodeURIComponent(home), "index.html"))) return
  const file = Bun.file(join(publicDir, "_redirects"))
  const text = (await file.exists()) ? await file.text() : ""
  const bare = home.slice(0, -1)
  const decided = rulesOf(text).some((line) => {
    const from = line.trim().split(/\s+/)[0]!.replace(/:\w+/g, "*")
    return globsIntersect(from, home) || globsIntersect(from, bare)
  })
  if (!decided) await Bun.write(file, `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${home} ${bare} 200\n`)
}

/** The rule that uploads the server's `.mjs` modules beside `server/index.mjs`. Wrangler's default rules match no JavaScript file, so `find_additional_modules` alone uploads the entry only. */
export const SERVER_MODULE_RULE = { type: "ESModule", globs: ["**/*.mjs"] }

/** The app's `rules`, then `SERVER_MODULE_RULE` unless the app has an `ESModule` rule of its own. */
export function moduleRules(own: unknown): unknown[] {
  const rules = Array.isArray(own) ? own : []
  return rules.some((rule) => isRecord(rule) && rule.type === "ESModule") ? rules : [...rules, SERVER_MODULE_RULE]
}

/** `.output/wrangler.json` for `wrangler deploy`: the app's `wrangler.json`, `.jsonc` or `.toml` with the preset's keys over it, and `.wrangler/deploy/config.json` pointing at it. */
export async function finalizeCloudflare(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "cloudflare")
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const flags = Array.isArray(own.compatibility_flags) ? own.compatibility_flags : []
  const objects = durableObjects(
    own,
    serverExports(doorTable(hamur))
      .filter(({ durable }) => durable)
      .map(({ name }) => name),
  )
  const branched = Object.keys(await serverBranches(hamur)).length > 0
  const { assets, warnings } = cloudflareAssets(hamur, own)
  for (const warning of warnings) buildLogger("hamur").warn(warning)
  const mapWarning =
    own.upload_source_maps === undefined
      ? await sourceMapLimitWarning(
          join(hamur.options.outputDir, "server"),
          resolveSourcemap(hamur.options).serverSources,
          typeof hamur.options.build.sourcemap === "string",
        )
      : undefined
  if (mapWarning) buildLogger("hamur").warn(mapWarning)
  const config = {
    name: await projectName(hamur),
    ...relocateWranglerPaths(hamur, own),
    ...(mapWarning ? { upload_source_maps: false } : {}),
    main: "server/index.mjs",
    compatibility_date: compatibilityDate(own),
    compatibility_flags: compatibilityFlags(hamur, flags),
    no_bundle: true,
    ...(branched ? { find_additional_modules: true, rules: moduleRules(own.rules) } : {}),
    assets,
    ...cronTriggers(hamur, own),
    ...taskQueue(own, platformQueue(hamur)),
    ...storageResources(hamur, own),
    ...objects,
    ...(hamur.options.cloudflare.observability && own.observability === undefined
      ? { observability: { enabled: true } }
      : {}),
    ...(usesSocketObject(hamur) ? socketObjectConfig({ ...own, ...objects }) : {}),
  }
  const output = join(hamur.options.outputDir, "wrangler.json")
  await Bun.write(output, `${JSON.stringify(config, null, 2)}\n`)
  const deployConfig = join(hamur.options.rootDir, ".wrangler/deploy/config.json")
  const configPath = relative(dirname(deployConfig), output).split(sep).join("/")
  await Bun.write(deployConfig, `${JSON.stringify({ configPath }, null, 2)}\n`)
  await movePublicBelowBase(hamur)
  await writeRuleFiles(hamur, join(hamur.options.outputDir, "public"), true)
  await keepHomeSlash(hamur, assets.html_handling)
  buildLogger("hamur").info(`Deploy with: ${WRANGLER_DEPLOY}`)
}

/** A page or handler path as a glob, each param segment (`:id`, `:id?`, `**`, `**:rest`) a `*`. */
export function pathGlob(path: string): string {
  return (
    path
      .split("/")
      .map((segment) => (/[:*[]/.test(segment) ? "*" : segment))
      .join("/") || "/"
  )
}

function pageGlobs(routes: RouteRecord[]): string[] {
  return routes.flatMap((route) => [
    ...(route.pathless ? [] : [route.path, ...(route.aliases ?? [])].map(pathGlob)),
    ...pageGlobs(route.children),
  ])
}

/** The paths below `app.baseURL` that the worker answers under the build assets directory and beside it: server functions, islands, server components, tasks, and the endpoints of `revalidate`, `clientReports`, `metrics`, `openapi` and `syncedState`. */
export function workerEndpoints(hamur: HamurContext): string[] {
  const { server } = hamur.options
  const paths = [
    "/_hamur/fn/*",
    "/_hamur/islands/*",
    "/_hamur/components/*",
    "/_hamur/tasks/*",
    "/_hamur/revalidate",
    "/_hamur/reports",
    "/_hamur/health",
    "/_hamur/metrics",
    "/_hamur/openapi.json",
    "/_hamur/synced",
    "/_hamur/cron",
    server.revalidate ? server.revalidate.path : undefined,
    server.clientReports ? server.clientReports.path : undefined,
    server.health ? server.health.path : undefined,
    server.metrics && server.metrics.prometheus ? server.metrics.prometheus.path : undefined,
    server.openapi ? server.openapi.path : undefined,
    server.openapi && server.openapi.ui ? server.openapi.ui.path : undefined,
    server.syncedState ? server.syncedState.path : undefined,
  ]
  return paths.filter((path): path is string => typeof path === "string")
}

/** The keys of the app's wrangler config that a Pages project does not take: an entry, assets, triggers and Durable Object migrations. */
const PAGES_UNSUPPORTED = [
  "main",
  "assets",
  "triggers",
  "migrations",
  "no_bundle",
  "find_additional_modules",
  "build",
  "site",
  "env",
]

/** `.output/public/_worker.js/index.js` (the server bundle as a Pages advanced-mode directory), `_routes.json`, `_headers` and `_redirects`; `.output/wrangler.json` for `wrangler pages deploy` when the app's config has bindings. */
export async function finalizeCloudflarePages(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "cloudflare-pages")
  const log = buildLogger("hamur")
  const publicDir = join(hamur.options.outputDir, "public")
  await movePublicBelowBase(hamur)
  await writeRuleFiles(hamur, publicDir, true)
  const own = selectEnvironment(appWranglerConfig(hamur.options.rootDir), hamur.options.cloudflare.env)
  const { value, needed, warnings: workerWarnings } = runWorkerFirst(hamur, {})
  for (const warning of workerWarnings) log.warn(diagnostic("HAMUR_W2061", warning))
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const files = (await readdir(publicDir, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(publicDir, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .filter((path) => !PAGES_META.has(path.slice(1)) && !path.startsWith("/_worker.js/"))
  // Without it Pages answers a path no file has with the home page, status 200
  const notFound = Bun.file(join(publicDir, "404.html"))
  if (!(await notFound.exists())) await Bun.write(notFound, "Not Found")
  const { include, exclude, warnings } = pagesRoutes({
    files,
    home: `${base}/`,
    needed: value,
    kept: needed,
    guarded: everyRouteRule(hamur.routeRules).some(([, rule]) => rule.basicAuth || rule.ipRestriction),
    routes: [
      ...pageGlobs(hamur.routes),
      ...hamur.serverRoutes.map((route) => pathGlob(route.path)),
      ...workerEndpoints(hamur),
    ].map((path) => `${base}${path}`),
    given: hamur.options.cloudflarePages.routes,
  })
  for (const warning of warnings) log.warn(diagnostic("HAMUR_W2062", warning))
  await Bun.write(join(publicDir, "_routes.json"), `${JSON.stringify({ version: 1, include, exclude }, null, 2)}\n`)

  const worker = join(publicDir, "_worker.js")
  await rm(worker, { recursive: true, force: true })
  await cp(join(hamur.options.outputDir, "server"), worker, { recursive: true })
  const entry = join(worker, "index.mjs")
  if (await Bun.file(entry).exists()) {
    await Bun.write(
      join(worker, "index.js"),
      (await Bun.file(entry).text()).replaceAll("index.mjs.map", "index.js.map"),
    )
    await rm(entry)
    const map = Bun.file(`${entry}.map`)
    if (await map.exists()) {
      await Bun.write(join(worker, "index.js.map"), map)
      await rm(`${entry}.map`)
    }
  }

  const resources = storageResources(hamur, own)
  const kept = Object.fromEntries(Object.entries(own).filter(([key]) => !PAGES_UNSUPPORTED.includes(key)))
  if (Object.keys(kept).length || Object.keys(resources).length) {
    const flags = Array.isArray(own.compatibility_flags) ? own.compatibility_flags : []
    const config = {
      name: await projectName(hamur),
      ...relocateWranglerPaths(hamur, kept),
      ...(isRecord(own.queues) ? { queues: { ...own.queues, consumers: undefined } } : {}),
      compatibility_date: compatibilityDate(own),
      compatibility_flags: [...new Set(["nodejs_compat", ...flags])],
      ...resources,
      pages_build_output_dir: "public",
    }
    await Bun.write(join(hamur.options.outputDir, "wrangler.json"), `${JSON.stringify(config, null, 2)}\n`)
  }
  log.info("Deploy with: wrangler pages deploy .output/public")
}

/** The consumer group of the queue trigger, `_hamur/vercel/queue` encoded as `@vercel/build-utils`' `sanitizeConsumerName` writes it into a processed trigger, which a prebuilt output must carry itself. */
export const VERCEL_QUEUE_CONSUMER = "__hamur_Svercel_Squeue"

/** The folder of a branch's function below `functions/` is `_hamur/branch/<id>.func`. */
const VERCEL_BRANCH = "_hamur/branch"

/** Node.js runtime of the Vercel function: the lowest Node the output supports. */
export const VERCEL_RUNTIME = "nodejs24.x"

/** `runtime` and `bunVersion` of a `vercel.runtime: "bun"` function; Vercel's pages list neither for the Build Output API, so the vercel-smoke deploy settles them. */
export const VERCEL_BUN_RUNTIME = "bun1.x"
export const VERCEL_BUN_VERSION = "1.x"

/** `.vc-config.json` of an Edge Function; `regions` is the one setting of `vercel.functions` and of a `function` rule it reads. */
export const vercelEdgeConfig = (regions?: string[]) => ({
  runtime: "edge",
  entrypoint: "index.mjs",
  ...(regions ? { regions } : {}),
})

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
export const IMMUTABLE = "public, max-age=31536000, immutable"

/** A route rule pattern as a Vercel `src` regex below `baseURL`; `**` and `**:name` are the capture group `$1`, `:name` a segment as `*` is, `:name?` an optional one. */
export function vercelSource(pattern: string, baseURL = "/"): string {
  const base = escapeRegex(baseURL.replace(/\/+$/, ""))
  let source = ""
  let open = true
  for (const segment of ruleSegments(pattern)) {
    if (segment.kind === "rest") {
      source += "(?:/(.*))?"
      open = false
    } else if (segment.kind === "optional") source += "(?:/[^/]+)?"
    else source += segment.kind === "one" ? "/[^/]+" : `/${escapeRegex(segment.text)}`
  }
  return `^${base}${source}${open ? "/?" : ""}$`
}

/** A rule's `headers` and `noindex` as the platform files carry them; a `false` header cannot be removed there, so it is left out. */
export function ruleHeaders(rule: RouteRule): Record<string, string> {
  const headers: Record<string, string> = {}
  for (const [name, value] of Object.entries(rule.headers ?? {})) if (value !== false) headers[name] = value
  return { ...headers, ...(rule.noindex ? { "x-robots-tag": "noindex" } : {}) }
}

/** Cloudflare's `_headers` takes `! name`, which drops a header a less specific block set; Netlify's parser skips such a line and joins the values of every matching block. */
const DETACHES_HEADERS = new Set(["cloudflare", "cloudflare-pages"])
const JOINS_HEADERS = new Set(["netlify", "static"])

/** The rule's headers that change a security header, as `[name as written, value]`. */
function securityOverrides(hamur: HamurContext, rule: RouteRule): Array<[string, string | false]> {
  const defaults = hamur.options.server.securityHeaders
  return Object.entries(rule.headers ?? {}).filter(([name, value]) => {
    const fallback = defaults[name.toLowerCase()]
    return fallback !== undefined && (value === false || value.trim().toLowerCase() !== fallback.toLowerCase())
  })
}

/** One warning per rule pattern and security header that the platform's own files cannot change as the rule says. */
export function removedHeaderWarnings(hamur: HamurContext, preset: string): string[] {
  if (DETACHES_HEADERS.has(preset)) return []
  const defaults = hamur.options.server.securityHeaders
  const warnings: string[] = []
  for (const [pattern, rule] of sortRouteRules(hamur.routeRules)) {
    if (hasConstraint(pattern)) continue
    for (const [name, value] of securityOverrides(hamur, rule)) {
      const key = name.toLowerCase()
      if (value === false)
        warnings.push(
          `Route rule ${JSON.stringify(pattern)} headers.${name} is false: files the ${preset} platform serves under it keep the default; the function's answers do not.`,
        )
      else if (JOINS_HEADERS.has(runtimeName(preset))) {
        warnings.push(
          `Route rule ${JSON.stringify(pattern)} headers.${name} replaces a security header: files the ${preset} platform serves under it send the default and this value joined (${JSON.stringify(`${defaults[key]}, ${value}`)}); the function's answers do not. Set server.securityHeaders[${JSON.stringify(key)}] to false to leave it to your rules.`,
        )
      }
    }
  }
  return warnings
}

/**
 * A route rule redirect target as the platform files and the build check see it: the part before
 * `**` (or the whole literal target) through `redirectTarget`. Throws when the target is refused: a bad scheme, or a
 * `**` with no path or host of its own before it, which would let the request choose where it goes.
 */
export function ruleRedirectTarget(to: string): string {
  const at = to.indexOf("**")
  if (at === -1) return redirectTarget(to)
  return `${wildcardPrefix(to, at, "Redirect")}${to.slice(at)}`
}

/** A route rule proxy target as the build check sees it: returned as it is, refused like a redirect target when its `**` could let the request choose the upstream. */
export function ruleProxyTarget(to: string): string {
  const at = to.indexOf("**")
  if (at !== -1) wildcardPrefix(to, at, "Proxy")
  return to
}

function wildcardPrefix(to: string, at: number, kind: "Redirect" | "Proxy"): string {
  const prefix = redirectTarget(to.slice(0, at))
  if (/^[\\/]*$/.test(prefix) || /^[A-Za-z][A-Za-z\d+.-]*:[\\/]*$/.test(prefix)) {
    throw new TypeError(
      kind === "Redirect"
        ? `Redirect target ${JSON.stringify(to)} starts with **, so the request would choose the target; put a path or host before **`
        : `Proxy target ${JSON.stringify(to)} starts with **, so the request would choose the upstream; put a host before **`,
    )
  }
  assertWildcardHost(to, kind)
  return prefix
}

export function redirectOf(rule: RouteRule): { to: string; status: number } | undefined {
  if (!rule.redirect) return undefined
  return typeof rule.redirect === "string"
    ? { to: ruleRedirectTarget(rule.redirect), status: 307 }
    : { to: ruleRedirectTarget(rule.redirect.to), status: rule.redirect.status ?? 307 }
}

const vercelCondition = (condition: Condition) =>
  condition.type === "host"
    ? { type: "host", value: `^(?:${condition.value})$` }
    : {
        type: condition.type,
        key: condition.key,
        ...(condition.value === undefined ? {} : { value: `^(?:${condition.value})$` }),
      }

/**
 * A conditional key's entries as Vercel's `has` and `missing`, each value anchored as the server matches it. Vercel applies every
 * matching `continue` route while the server takes the first entry that applies, so each entry also misses the one `has` of every earlier
 * entry; `undefined` when an earlier entry is not one `has` condition, which Vercel cannot negate exactly.
 */
export function vercelEntries(
  entries: RuleEntry[],
): Array<{ entry: RuleEntry; has?: unknown[]; missing?: unknown[] }> | undefined {
  const out: Array<{ entry: RuleEntry; has?: unknown[]; missing?: unknown[] }> = []
  const earlier: Condition[] = []
  for (const [at, entry] of entries.entries()) {
    const has = entry.when?.has ?? []
    const missing = [...(entry.when?.missing ?? []), ...earlier]
    out.push({
      entry,
      ...(has.length ? { has: has.map(vercelCondition) } : {}),
      ...(missing.length ? { missing: missing.map(vercelCondition) } : {}),
    })
    if (!has.length && !entry.when?.missing?.length) break
    if (at === entries.length - 1) break
    if (has.length !== 1 || entry.when?.missing?.length) return undefined
    earlier.push(has[0]!)
  }
  return out
}

const setsHeaders = (entry: RouteRule) => Object.keys(ruleHeaders(entry)).length > 0

/** The patterns whose rule says `prerender: "shell"` that a platform file can name (a regex constraint cannot be). */
function shellPatterns(hamur: HamurContext): string[] {
  const patterns = routeRuleKeys(hamur.routeRules)
    .filter(({ pattern, entries }) => !hasConstraint(pattern) && entries.some((entry) => entry.prerender === "shell"))
    .map(({ pattern }) => pattern)
  return [...new Set(patterns)]
}

/**
 * What the platform files put on a shell path, after every rule's headers: its answer holds the visitor's holes, so no CDN
 * stores it, whatever a wider rule asks; a CDN reads its own header before `cache-control`, so each is `no-store` too.
 */
function shellHeaders(preset: "vercel" | "netlify"): Record<string, string> {
  return {
    "cache-control": "private, no-store",
    "cdn-cache-control": "no-store",
    [`${preset}-cdn-cache-control`]: "no-store",
  }
}

/** One warning per key whose `headers` or `noindex` the function alone applies: a method key, a regex constraint, or a condition the platform files cannot test (on vercel, one `vercelEntries` cannot write). */
export function functionHeaderWarnings(hamur: HamurContext, preset: string): string[] {
  const warnings: string[] = []
  for (const { key, method, pattern, entries, rule } of routeRuleKeys(hamur.routeRules)) {
    const constrained = hasConstraint(pattern)
    if (method === undefined && rule && !constrained) continue
    if (method === undefined && !constrained && preset === "vercel" && vercelEntries(entries)) continue
    const names = (["headers", "noindex"] as const).filter((name) =>
      entries.some((entry) =>
        name === "headers" ? Object.keys(entry.headers ?? {}).length > 0 : entry.noindex === true,
      ),
    )
    if (!names.length) continue
    const verb = names.length === 1 && names[0] === "noindex" ? "is" : "are"
    warnings.push(
      `Route rule ${JSON.stringify(key)} ${names.join(" and ")} ${verb} matched by the function only (${method !== undefined ? "method key" : constrained ? "regex constraint" : "condition"}): files the ${preset} platform serves under it do not get them.`,
    )
  }
  return warnings
}

/**
 * On Vercel: build assets immutable, then `headers`/`noindex` (least specific first, so a more specific value
 * is applied last), then files, then the function, which answers `redirect` rules itself so the request query is kept;
 * the `server.csp` directives a meta cannot hold go on files only.
 */
export function vercelRoutes(
  hamur: HamurContext,
  branches: Map<string, string[]> = new Map(),
  files = false,
): unknown[] {
  const { baseURL } = hamur.options.app
  const rules = routeRuleKeys(hamur.routeRules)
  const assets = assetsPath(hamur)
  const routes: unknown[] = []
  const { securityHeaders, csp } = hamur.options.server
  const cspFiles = csp ? headerOnlyPolicy(csp) : undefined
  if (Object.keys(securityHeaders).length)
    routes.push({ src: "^/.*$", headers: { ...securityHeaders }, continue: true })
  if (assets) {
    const dir = `${escapeRegex(baseURL.replace(/\/+$/, ""))}/${escapeRegex(assets.replace(/\/$/, ""))}`
    routes.push({ src: `^${dir}/(?!data/).+$`, headers: { "cache-control": IMMUTABLE }, continue: true })
  }
  for (const { pattern, method, entries, rule } of rules) {
    if (method !== undefined || hasConstraint(pattern)) continue
    const written = rule ? [{ entry: rule }] : (vercelEntries(entries) ?? [])
    for (const { entry, ...conditions } of written) {
      if (setsHeaders(entry))
        routes.push({ src: vercelSource(pattern, baseURL), ...conditions, headers: ruleHeaders(entry), continue: true })
    }
  }
  for (const pattern of shellPatterns(hamur))
    routes.push({ src: vercelSource(pattern, baseURL), headers: shellHeaders("vercel"), continue: true })
  if (files) routes.push(...vercelFileRoutes(hamur))
  else if (scheduledTaskTable(hamur).length)
    routes.push({
      src: `^${escapeRegex(baseURL.replace(/\/+$/, ""))}/_hamur/cron$`,
      headers: { "cache-control": "no-store" },
      continue: true,
    })
  routes.push({ handle: "filesystem" })
  if (!files) {
    routes.push(...vercelProxyRoutes(hamur, (pattern) => vercelSource(pattern, baseURL)))
    routes.push(...vercelIsrRoutes(hamur, (pattern) => vercelSource(pattern, baseURL)))
    for (const { pattern, hash } of functionRules(hamur).ordered)
      routes.push({ src: vercelSource(pattern, baseURL), dest: `/__hamur-${hash}` })
    for (const [id, patterns] of branches) {
      for (const pattern of patterns)
        routes.push({ src: vercelSource(pattern.replace(/\/:[^/]+/g, "/*"), baseURL), dest: `/${VERCEL_BRANCH}/${id}` })
    }
    routes.push({ src: "^/.*$", dest: "/__hamur" })
  }
  // The "hit" phase runs only for a file of static/, so the function's documents keep the full policy they send.
  if (csp && cspFiles)
    routes.push(
      { handle: "hit" },
      {
        src: "^/.*$",
        headers: { [cspHeaderName(csp.reportOnly)]: cspFiles, ...Object.fromEntries(reportingEndpoints(csp)) },
        continue: true,
      },
    )
  return routes
}

/** What `vercel-static` writes after the header routes and before the files: each unconditional `redirect` rule as a route, most specific first, `**` in `to` as `$1`. */
function vercelFileRoutes(hamur: HamurContext): unknown[] {
  const { baseURL } = hamur.options.app
  const log = buildLogger("hamur")
  const routes: unknown[] = []
  let literal = false
  for (const { key, pattern, method, rule } of routeRuleKeys(hamur.routeRules).toReversed()) {
    if (method !== undefined || !rule || hasConstraint(pattern)) continue
    if (typeof rule.rewrite === "string")
      log.warn(
        diagnostic(
          "HAMUR_W2063",
          `Route rule ${JSON.stringify(key)} rewrite is not written: the vercel-static preset has no function to answer it`,
        ),
      )
    const redirect = redirectOf(rule)
    if (!redirect) continue
    if (/(^|\/):[A-Za-z_]/.test(redirect.to)) {
      log.warn(
        diagnostic(
          "HAMUR_W2064",
          `Route rule ${JSON.stringify(key)} redirect is not written: a Vercel route cannot fill a :param in ${JSON.stringify(redirect.to)}`,
        ),
      )
      continue
    }
    if (!redirect.to.includes("**")) literal = true
    routes.push({
      src: vercelSource(pattern, baseURL),
      status: redirect.status,
      headers: { location: fillTarget(redirect.to, "$1", {}, "file") },
    })
  }
  if (redirectEntries(hamur.options).length)
    log.warn(
      diagnostic(
        "HAMUR_W2065",
        `The redirects file is not written to config.json: the vercel-static preset has no function to answer it`,
      ),
    )
  if (literal)
    log.info(
      "redirect rules are written as routes in config.json; a redirect to a literal target drops the request query, one with ** keeps the path",
    )
  return routes
}

type FunctionSetting = NonNullable<RouteRule["function"]>
export interface FunctionGroup {
  hash: string
  setting: FunctionSetting
  patterns: string[]
}

/** The `function` rules, most specific first (the order the platform tries them in), and one group per distinct setting; a method key or a regex constraint cannot be written as a platform path, so it is `skipped`. */
export function functionRules(hamur: HamurContext): {
  ordered: Array<{ pattern: string; hash: string }>
  groups: FunctionGroup[]
  skipped: string[]
} {
  const groups = new Map<string, FunctionGroup>()
  const ordered: Array<{ pattern: string; hash: string }> = []
  const skipped: string[] = []
  for (const { key, method, pattern, rule } of routeRuleKeys(hamur.routeRules).toReversed()) {
    const given = rule?.function
    if (!given) continue
    if (method !== undefined || hasConstraint(pattern)) {
      skipped.push(
        `Route rule ${JSON.stringify(key)} function is ignored on the ${hamur.options.preset} preset (${method !== undefined ? "method key" : "regex constraint"})`,
      )
      continue
    }
    const setting: FunctionSetting = {
      ...(given.maxDuration === undefined ? {} : { maxDuration: given.maxDuration }),
      ...(given.memory === undefined ? {} : { memory: given.memory }),
      ...(given.regions === undefined ? {} : { regions: given.regions }),
      ...(given.runtime === undefined ? {} : { runtime: given.runtime }),
    }
    const hash = createHash("sha256").update(JSON.stringify(setting)).digest("hex").slice(0, 8)
    const group = groups.get(hash) ?? { hash, setting, patterns: [] }
    group.patterns.push(pattern)
    groups.set(hash, group)
    ordered.push({ pattern, hash })
  }
  return { ordered, groups: [...groups.values()], skipped }
}

/** One `crons` entry per distinct Vercel form of `scheduledTasks`, calling `<baseURL>_hamur/cron?expr=<form>`. */
export function vercelCrons(hamur: HamurContext): Array<{ path: string; schedule: string }> {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const forms = [...new Set(scheduledTaskTable(hamur).map((entry) => entry.schedule))]
  return forms.map((schedule) => ({ path: `${base}/_hamur/cron?expr=${encodeURIComponent(schedule)}`, schedule }))
}

/** Build Output API v3 under `.vercel/output/`: `config.json`, `static/`, the Node function `__hamur.func`, a prerender function per `isr` pattern and, with `tasks.queue`, the private queue consumer `_hamur/vercel/queue.func`. */
export async function finalizeVercel(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "vercel")
  await rateLimitInMemory(hamur, "vercel")
  warnPlatformLimits(hamur, "vercel")
  const out = join(hamur.options.rootDir, ".vercel/output")
  const func = join(out, "functions/__hamur.func")
  await rm(out, { recursive: true, force: true })
  await mkdir(func, { recursive: true })
  await copyPublicBelowBase(hamur, join(out, "static"))
  const server = join(hamur.options.outputDir, "server")
  await cp(server, func, {
    recursive: true,
    filter: (source) => relative(server, source) !== "isr",
  })
  await Bun.write(join(func, "package.json"), `${JSON.stringify({ type: "module" }, null, 2)}\n`)
  const onEdge = hamur.options.vercel.runtime === "edge"
  const vcConfig = onEdge
    ? vercelEdgeConfig(hamur.options.vercel.functions.regions)
    : hamur.options.vercel.runtime === "bun"
      ? {
          ...hamur.options.vercel.functions,
          runtime: VERCEL_BUN_RUNTIME,
          bunVersion: VERCEL_BUN_VERSION,
          handler: "index.mjs",
          supportsResponseStreaming: true,
        }
      : {
          ...hamur.options.vercel.functions,
          runtime: VERCEL_RUNTIME,
          handler: "index.mjs",
          launcherType: "Nodejs",
          shouldAddHelpers: false,
          supportsResponseStreaming: true,
        }
  await Bun.write(join(func, ".vc-config.json"), `${JSON.stringify(vcConfig, null, 2)}\n`)
  const queue = platformQueue(hamur)
  if (queue) {
    const consumer = join(out, "functions/_hamur/vercel/queue.func")
    await cp(func, consumer, { recursive: true })
    await Bun.write(join(consumer, "queue.mjs"), `import entry from "./index.mjs";\nexport default entry.queue;\n`)
    const triggers = {
      ...vcConfig,
      handler: "queue.mjs",
      experimentalTriggers: [{ type: "queue/v2beta", topic: queue.name, consumer: VERCEL_QUEUE_CONSUMER }],
    }
    await Bun.write(join(consumer, ".vc-config.json"), `${JSON.stringify(triggers, null, 2)}\n`)
    buildLogger("hamur").warn(diagnostic("HAMUR_W2066", "Vercel Queues is a beta feature"))
  }
  const table = await serverBranches(hamur)
  const branches = branchRoutes(table)
  for (const id of branches.keys()) {
    const others = new Set(Object.values(table).filter((other) => other !== id))
    await cp(func, join(out, "functions", VERCEL_BRANCH, `${id}.func`), {
      recursive: true,
      filter: (source) => !others.has(relative(func, source).split(sep)[0]!),
    })
  }
  await writeVercelIsr(hamur, join(out, "functions"), func)
  const { groups, skipped } = functionRules(hamur)
  for (const { hash, setting } of groups) {
    const sibling = join(out, "functions", `__hamur-${hash}.func`)
    const edge = join(hamur.options.outputDir, "server-edge")
    if (setting.runtime === "edge" && !onEdge)
      await cp(edge, sibling, { recursive: true, filter: (source) => !source.endsWith(".map") })
    else await cp(func, sibling, { recursive: true })
    const { runtime: _runtime, ...rest } = setting
    const config =
      setting.runtime === "edge" || onEdge
        ? vercelEdgeConfig(setting.regions ?? hamur.options.vercel.functions.regions)
        : { ...vcConfig, ...rest }
    await Bun.write(join(sibling, ".vc-config.json"), `${JSON.stringify(config, null, 2)}\n`)
  }
  for (const warning of skipped) buildLogger("hamur").warn(diagnostic("HAMUR_W2047", warning))
  const crons = vercelCrons(hamur)
  const { images } = hamur.options.vercel.config
  const platform = {
    version: 3,
    routes: vercelRoutes(hamur, branches),
    ...(crons.length ? { crons } : {}),
    ...(images && Object.keys(images).length ? { images } : {}),
  }
  await Bun.write(join(out, "config.json"), `${JSON.stringify(platform, null, 2)}\n`)
  for (const warning of removedHeaderWarnings(hamur, "vercel"))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2067", warning))
  for (const warning of functionHeaderWarnings(hamur, "vercel"))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2068", warning))
}

function checkLine(text: string, what: string): string {
  if (/[\r\n]/.test(text)) throw new Error(`Route rule ${what} ${JSON.stringify(text)} cannot contain a line break`)
  return text
}

/**
 * The `_headers`/`_redirects` paths for a pattern: `*` → `*` or `:pN`, `:name` → `:name`, `/x/:name?` → `/x` and `/x/:name`, `/x/**` and
 * `/x/**:name` → `/x` and `/x/*` (whose rest is `:splat`); `params` is what each target `:name` becomes on that path.
 */
function platformPaths(
  pattern: string,
  baseURL: string,
  single: "*" | ":p",
): Array<{ path: string; rest: string; params: Record<string, string> }> {
  if (/\s/.test(pattern))
    throw new Error(`Route rule pattern ${JSON.stringify(pattern)} cannot contain whitespace for _headers/_redirects`)
  let paths = [{ path: baseURL.replace(/\/+$/, ""), params: {} as Record<string, string> }]
  let n = 0
  for (const segment of ruleSegments(pattern)) {
    if (segment.kind === "rest") {
      const { name } = segment
      return paths.flatMap(({ path, params }) => [
        { path: path || "/", rest: "", params: name === undefined ? params : { ...params, [name]: "" } },
        { path: `${path}/*`, rest: ":splat", params: name === undefined ? params : { ...params, [name]: ":splat" } },
      ])
    }
    if (segment.kind === "optional") {
      const text = `:${segment.name}`
      paths = paths.flatMap((one) => [
        one,
        { path: `${one.path}/${text}`, params: { ...one.params, [segment.name]: text } },
      ])
      continue
    }
    const text =
      segment.kind === "static"
        ? segment.text
        : segment.name !== undefined
          ? `:${segment.name}`
          : single === "*"
            ? "*"
            : `:p${++n}`
    const name = segment.kind === "one" ? segment.name : undefined
    paths = paths.map((one) => ({
      path: `${one.path}/${text}`,
      params: name === undefined ? one.params : { ...one.params, [name]: text },
    }))
  }
  return paths.map(({ path, params }) => ({ path: path || "/", rest: "", params }))
}

/** Whether some path matches both patterns; a param, a constraint or an optional segment may be any text, a rest any rest. */
function overlaps(a: RuleSegment[], b: RuleSegment[]): boolean {
  for (let i = 0; ; i++) {
    const x = a[i]
    const y = b[i]
    if (x?.kind === "rest" || y?.kind === "rest" || x?.kind === "optional" || y?.kind === "optional") return true
    if (x === undefined || y === undefined) return x === y
    if (x.kind === "static" && y.kind === "static" && x.text !== y.text) return false
  }
}

/**
 * Whether a pattern or path may fall under a key that sets `basicAuth` or `ipRestriction`, of any method or entry. The platform
 * answers `_redirects` before the function checks access, so such a redirect stays with the function.
 */
export function underAccessRule(hamur: HamurContext): (pattern: string) => boolean {
  const guarded = everyRouteRule(hamur.routeRules)
    .filter(([, rule]) => rule.basicAuth || rule.ipRestriction)
    .map(([key]) => ruleSegments(splitRuleKey(key).pattern))
  return (pattern) => {
    if (!guarded.length) return false
    const segments = ruleSegments(pattern)
    return guarded.some((guard) => overlaps(guard, segments))
  }
}

const staticSegments = (path: string): RuleSegment[] =>
  path
    .split("/")
    .filter(Boolean)
    .map((text): RuleSegment => ({ kind: "static", text }))

/**
 * Whether a pattern may match a path that a more specific key answers with `redirect` and `_redirects` cannot hold (a regex
 * constraint, a method, a condition). The platform reads the file before the function, so such a line would answer for that key;
 * without a function (the static presets) nothing else can answer, and the line stays.
 */
function shadowedByUnheld(hamur: HamurContext): (segments: RuleSegment[], above: number) => boolean {
  const unheld = routeRuleKeys(hamur.routeRules).flatMap(({ method, pattern, entries }, index) =>
    entries.some(
      (entry) => entry.redirect && (entry.when !== undefined || method !== undefined || hasConstraint(pattern)),
    )
      ? [{ index, segments: ruleSegments(pattern) }]
      : [],
  )
  return (segments, above) => unheld.some((key) => key.index > above && overlaps(key.segments, segments))
}

/**
 * For Netlify, Cloudflare and static: `_headers` (immutable build assets, rule `headers`/`noindex`) and the rule lines of `_redirects`.
 * A path appears once in each: the first, most specific redirect wins; header blocks of one path are merged, the more specific value
 * replacing a header of the same name. `listed` holds the redirects file's lines, which go before the rule lines; `held` names
 * the rule and file redirects left out because an access rule may cover them.
 */
export function ruleFiles(hamur: HamurContext): {
  headers: string
  redirects: string
  listed: string[]
  held: string[]
} {
  const { baseURL } = hamur.options.app
  const rules = sortRouteRules(hamur.routeRules)
  const blocks = new Map<string, Map<string, [string, string]>>()
  const detached = new Map<string, Map<string, string>>()
  const addHeaders = (path: string, headers: Array<[string, string]>) => {
    let block = blocks.get(path)
    if (!block) blocks.set(path, (block = new Map()))
    for (const [name, value] of headers) block.set(name.toLowerCase(), [name, value])
  }
  const detach = (path: string, names: string[]) => {
    if (!blocks.has(path)) blocks.set(path, new Map())
    let block = detached.get(path)
    if (!block) detached.set(path, (block = new Map()))
    for (const name of names) block.set(name.toLowerCase(), name)
  }
  const detaches = DETACHES_HEADERS.has(hamur.options.preset)
  const security = Object.entries(hamur.options.server.securityHeaders).map(([name, value]): [string, string] => [
    checkLine(name, "header"),
    checkLine(value, "header value"),
  ])
  const { csp } = hamur.options.server
  const cspFiles = csp ? headerOnlyPolicy(csp) : undefined
  if (csp && cspFiles)
    security.push(
      [cspHeaderName(csp.reportOnly), checkLine(cspFiles, "header value")],
      ...reportingEndpoints(csp).map(([name, value]): [string, string] => [name, checkLine(value, "header value")]),
    )
  if (security.length) addHeaders("/*", security)
  const assets = assetsPath(hamur)
  if (assets) addHeaders(`${baseURL.replace(/\/+$/, "")}/${assets}*`, [["Cache-Control", IMMUTABLE]])
  for (const [pattern, rule] of rules) {
    if (hasConstraint(pattern)) continue
    const headers = Object.entries(ruleHeaders(rule)).map(([name, value]): [string, string] => [
      checkLine(name, "header"),
      checkLine(value, "header value"),
    ])
    const overridden = detaches ? securityOverrides(hamur, rule).map(([name]) => checkLine(name, "header")) : []
    if (!headers.length && !overridden.length) continue
    for (const { path } of platformPaths(pattern, baseURL, "*")) {
      if (overridden.length) detach(path, overridden)
      if (headers.length) addHeaders(path, headers)
    }
  }
  // Workers apply `_headers` to static assets only; Netlify does not say that its rules skip a function's answer.
  if (hamur.options.preset === "netlify")
    for (const pattern of shellPatterns(hamur))
      for (const { path } of platformPaths(pattern, baseURL, "*"))
        addHeaders(path, Object.entries(shellHeaders("netlify")))
  const redirects = new Map<string, string>()
  const rewrites = runtimeName(hamur.options.preset) === "static"
  const guarded = underAccessRule(hamur)
  const held: string[] = []
  const shadowed = rewrites ? () => false : shadowedByUnheld(hamur)
  const order = routeRuleKeys(hamur.routeRules).map(({ key }) => key)
  const base = baseURL.replace(/\/+$/, "")
  const file = redirectsFile(hamur.options)
  const shown = file === undefined ? "redirects" : shownPath(hamur.options.rootDir, file)
  const heldByFile: string[] = []
  const listedPaths = new Set<string>()
  const listed = redirectEntries(hamur.options).flatMap(({ from, to, status }) => {
    if (guarded(from)) {
      heldByFile.push(`${shown} ${JSON.stringify(from)}`)
      return []
    }
    if (shadowed(staticSegments(from), -1)) return []
    for (const text of [from, to])
      if (/\s/.test(text))
        throw new Error(`redirects: ${JSON.stringify(text)} cannot contain whitespace for _redirects`)
    listedPaths.add(`${base}${from}`)
    return [`${base}${from} ${to} ${status}`]
  })
  for (const [pattern, rule] of rules.toReversed()) {
    if (hasConstraint(pattern)) continue
    const redirect =
      redirectOf(rule) ??
      (rewrites && typeof rule.rewrite === "string"
        ? { to: `${baseURL.replace(/\/+$/, "")}${rewriteTarget(rule.rewrite)}`, status: 200 }
        : undefined)
    if (!redirect) continue
    if (guarded(pattern)) {
      held.push(`route rule ${JSON.stringify(pattern)}`)
      continue
    }
    if (shadowed(ruleSegments(pattern), order.indexOf(pattern))) continue
    checkLine(redirect.to, redirect.status === 200 ? "rewrite" : "redirect")
    if (/\s/.test(redirect.to))
      throw new Error(
        `Route rule ${redirect.status === 200 ? "rewrite" : "redirect"} ${JSON.stringify(redirect.to)} cannot contain whitespace for _redirects`,
      )
    for (const { path, rest, params } of platformPaths(pattern, baseURL, ":p").toReversed()) {
      if (redirects.has(path) || listedPaths.has(path)) continue
      redirects.set(path, `${path} ${fillTarget(redirect.to, rest, params, "file")} ${redirect.status}`)
    }
  }
  if (hamur.options.app.trailingSlash === "always") {
    for (const route of hamur.routes) {
      if (/[:*\s]/.test(route.path)) continue
      const slashed = slashForm(`${base}${route.path === "/" ? "" : route.path}`, baseURL)
      if (slashed && !redirects.has(slashed.slice(0, -1)) && !listedPaths.has(slashed.slice(0, -1)))
        redirects.set(slashed.slice(0, -1), `${slashed.slice(0, -1)} ${slashed} 308`)
    }
  }
  const fallback = `${baseURL.replace(/\/+$/, "")}/*`
  if (hamur.options.app.history === "hash" && !redirects.has(fallback))
    redirects.set(fallback, `${fallback} ${fallback.slice(0, -1)}index.html 200`)
  const headerBlocks = [...blocks].map(([path, block]) => {
    const lines = [...(detached.get(path)?.values() ?? [])].map((name) => `  ! ${name}`)
    for (const [name, value] of block.values()) lines.push(`  ${name}: ${value}`)
    return `${path}\n${lines.join("\n")}\n`
  })
  held.push(...heldByFile)
  return {
    headers: headerBlocks.join("\n"),
    redirects: redirects.size ? `${[...redirects.values()].join("\n")}\n` : "",
    listed,
    held,
  }
}

const HEADERS_RULE_LIMIT = 100
const HEADERS_LINE_LIMIT = 2000
const REDIRECTS_STATIC_LIMIT = 2000
const REDIRECTS_DYNAMIC_LIMIT = 100
const REDIRECTS_LINE_LIMIT = 1000

/** The limits Cloudflare documents for `_headers` and `_redirects`; past them it drops rules without a word. Netlify documents none. */
export function ruleFileWarnings({ headers, redirects }: { headers: string; redirects: string }): string[] {
  const warnings: string[] = []
  const headerLines = headers.split("\n")
  const rules = headerLines.filter((line) => line !== "" && !/^[\s#]/.test(line)).length
  if (rules > HEADERS_RULE_LIMIT)
    warnings.push(`_headers has ${rules} rules; Cloudflare reads the first ${HEADERS_RULE_LIMIT} and ignores the rest`)
  const longHeaders = headerLines.filter((line) => line.length > HEADERS_LINE_LIMIT).length
  if (longHeaders)
    warnings.push(
      `_headers has ${longHeaders} line${longHeaders === 1 ? "" : "s"} over ${HEADERS_LINE_LIMIT} characters; Cloudflare does not accept them`,
    )
  const redirectLines = rulesOf(redirects)
  const dynamic = redirectLines.filter(isDynamic).length
  const fixed = redirectLines.length - dynamic
  if (fixed > REDIRECTS_STATIC_LIMIT)
    warnings.push(
      `_redirects has ${fixed} static rules; Cloudflare reads the first ${REDIRECTS_STATIC_LIMIT} and ignores the rest`,
    )
  if (dynamic > REDIRECTS_DYNAMIC_LIMIT)
    warnings.push(
      `_redirects has ${dynamic} dynamic rules; Cloudflare reads the first ${REDIRECTS_DYNAMIC_LIMIT} and ignores the rest`,
    )
  const longRedirects = redirectLines.filter((line) => line.length > REDIRECTS_LINE_LIMIT).length
  if (longRedirects)
    warnings.push(
      `_redirects has ${longRedirects} line${longRedirects === 1 ? "" : "s"} over ${REDIRECTS_LINE_LIMIT} characters; Cloudflare does not accept them`,
    )
  return warnings
}

const rulesOf = (redirects: string) => redirects.split("\n").filter((line) => line !== "" && !line.startsWith("#"))
const isDynamic = (line: string) => /[*:]/.test(line.split(" ")[0]!)

/**
 * On Cloudflare: the redirects file's lines that fit what is left of the static budget after the app's own lines and the rule
 * lines, none longer than a line may be; the worker answers the others from `#hamur/redirects`, and one info line says how many.
 */
function cloudflareListed(listed: string[], own: string | undefined, rules: string): string[] {
  const used = [...rulesOf(own ?? ""), ...rulesOf(rules)].filter((line) => !isDynamic(line)).length
  let room = Math.max(0, REDIRECTS_STATIC_LIMIT - used)
  const kept = listed.filter((line) => line.length <= REDIRECTS_LINE_LIMIT && room-- > 0)
  if (kept.length < listed.length) {
    buildLogger("hamur").info(
      `redirects: ${kept.length} of ${listed.length} entries are in _redirects (Cloudflare reads ${REDIRECTS_STATIC_LIMIT} static redirects); the worker answers the other ${listed.length - kept.length}`,
    )
  }
  return kept
}

const GENERATED = "# Generated by Hamur"

/** The user's own file text, then `# Generated by Hamur` and Hamur's lines; both hosts apply the first matching `_redirects` line, so the user's win. */
function mergeRuleFile(own: string | undefined, generated: string): string {
  if (own === undefined) return generated
  if (!generated) return own
  return `${own}${own === "" || own.endsWith("\n") ? "" : "\n"}${GENERATED}\n${generated}`
}

/** Writes `_headers` and `_redirects` into `dir` after the app's own `public/_headers` and `public/_redirects`; with `limits`, warns past Cloudflare's documented limits on the merged files. */
export async function writeRuleFiles(hamur: HamurContext, dir: string, limits = false): Promise<void> {
  for (const warning of removedHeaderWarnings(hamur, hamur.options.preset))
    buildLogger("hamur").warn(diagnostic("HAMUR_W2067", warning))
  if (runtimeName(hamur.options.preset) !== "static")
    for (const warning of functionHeaderWarnings(hamur, hamur.options.preset))
      buildLogger("hamur").warn(diagnostic("HAMUR_W2068", warning))
  const { listed, held, ...files } = ruleFiles(hamur)
  if (held.length) {
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W2069",
        `_redirects leaves out the redirects that basicAuth or ipRestriction may cover, since the ${hamur.options.preset} platform answers _redirects before the function checks access; the function answers them: ${held.join(", ")}`,
      ),
    )
  }
  const merged = { headers: "", redirects: "" }
  for (const name of ["headers", "redirects"] as const) {
    const file = Bun.file(join(hamur.options.publicDir, `_${name}`))
    const own = (await file.exists()) ? await file.text() : undefined
    const lines =
      name === "redirects"
        ? runtimeName(hamur.options.preset) === "cloudflare"
          ? cloudflareListed(listed, own, files.redirects)
          : listed
        : []
    const generated = `${lines.map((line) => `${line}\n`).join("")}${files[name]}`
    merged[name] = mergeRuleFile(own, generated)
    if (generated) await Bun.write(join(dir, `_${name}`), merged[name])
  }
  if (limits)
    for (const warning of ruleFileWarnings(merged)) buildLogger("hamur").warn(diagnostic("HAMUR_W2070", warning))
}

/** `images` into `.netlify/v1/config.json`, which other tools write too: the file's other keys stay, Hamur's image keys win, an empty `images` writes nothing. */
async function writeNetlifyConfig(hamur: HamurContext): Promise<void> {
  const { images } = hamur.options.netlify.config
  if (!images || !Object.keys(images).length) return
  const path = join(hamur.options.rootDir, ".netlify/v1/config.json")
  let existing: Record<string, unknown> = {}
  if (await Bun.file(path).exists()) {
    const parsed: unknown = await Bun.file(path)
      .json()
      .catch(() => undefined)
    if (!isPlainObject(parsed))
      throw new Error(
        `${relative(hamur.options.rootDir, path)} is not a JSON object; fix or remove it so the build can add its images settings`,
      )
    existing = parsed
  }
  const merged = { ...existing, images: merge(images, isPlainObject(existing.images) ? existing.images : {}) }
  await Bun.write(path, `${JSON.stringify(merged, null, 2)}\n`)
}

/** A rule pattern as Netlify `path` values; `/x/**` is `/x` and `/x/*`. */
function netlifyPaths(pattern: string): string[] {
  const segments = pattern.split("/")
  const last = segments.at(-1)!
  if (!last.startsWith("**")) return [pattern]
  const prefix = segments.slice(0, -1).join("/")
  return [prefix || "/", `${prefix}/*`]
}

/** `dist/` (public files and `_headers`/`_redirects`) and the self-contained Functions v2 function `.netlify/v1/functions/server/`. */
export async function finalizeNetlify(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "netlify")
  await rateLimitInMemory(hamur, "netlify")
  warnPlatformLimits(hamur, "netlify")
  const { rootDir, outputDir } = hamur.options
  const dist = join(rootDir, "dist")
  await rm(dist, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, dist)
  await writeRuleFiles(hamur, dist)
  await writeNetlifyConfig(hamur)
  const func = join(rootDir, ".netlify/v1/functions/server")
  await rm(func, { recursive: true, force: true })
  await cp(join(outputDir, "server"), join(func, "app"), { recursive: true })
  const own = hamur.options.netlify.functions
  const included = (await hasCopiedServerAssets(hamur))
    ? {
        includedFiles: [
          ...new Set([...(Array.isArray(own.includedFiles) ? (own.includedFiles as string[]) : []), "app/assets/**"]),
        ],
      }
    : {}
  const config = { ...own, ...included, path: "/*", preferStatic: true }
  await Bun.write(
    join(func, "server.mjs"),
    `export { default } from "./app/index.mjs";\nexport const config = ${JSON.stringify(config)};\n`,
  )
  const functions = join(rootDir, ".netlify/v1/functions")
  for (const file of await readdir(functions))
    if (/^hamur-(?:cron-\d+|branch-[a-z][a-z0-9-]*|fn-[0-9a-f]{8})\.mjs$/.test(file)) await rm(join(functions, file))
  const { path: _path, preferStatic: _preferStatic, ...cronOwn } = own
  const cronIncluded = included.includedFiles
    ? {
        includedFiles: [
          ...new Set([
            ...(Array.isArray(own.includedFiles) ? (own.includedFiles as string[]) : []),
            "server/app/assets/**",
          ]),
        ],
      }
    : {}
  for (const [n, entry] of scheduledTaskTable(hamur).entries()) {
    const source = [
      'import app from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...cronOwn, ...cronIncluded, schedule: entry.schedule })};`,
      `export default async () => (await app.scheduled(${n}), new Response(null, { status: 204 }));`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-cron-${n}.mjs`), source)
  }
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  for (const [id, patterns] of branchRoutes(await serverBranches(hamur))) {
    const paths = [
      ...new Set(
        patterns.flatMap((pattern) =>
          pattern.endsWith("/**") ? [pattern.slice(0, -3) || "/", `${pattern.slice(0, -2)}*`] : [pattern],
        ),
      ),
    ].map((path) => `${base}${path}`)
    const source = [
      'export { default } from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...own, ...cronIncluded, path: paths, preferStatic: true })};`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-branch-${id}.mjs`), source)
  }
  const { groups, skipped } = functionRules(hamur)
  for (const { hash, setting, patterns } of groups) {
    if (setting.runtime === "edge") {
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2071",
          `function.runtime "edge" is not read on the netlify preset (route rules ${patterns.map((pattern) => JSON.stringify(pattern)).join(", ")}); use --preset netlify-edge`,
        ),
      )
      continue
    }
    const { maxDuration: _maxDuration, memory, regions } = setting
    const mapped = {
      ...(memory === undefined ? {} : { memory }),
      ...(regions?.[0] === undefined ? {} : { region: regions[0] }),
    }
    const paths = [...new Set(patterns.flatMap(netlifyPaths))].map((path) => `${base}${path}`)
    const source = [
      'export { default } from "./server/app/index.mjs";',
      `export const config = ${JSON.stringify({ ...cronOwn, ...cronIncluded, ...mapped, path: paths, preferStatic: true })};`,
      "",
    ].join("\n")
    await Bun.write(join(functions, `hamur-fn-${hash}.mjs`), source)
  }
  for (const [pattern, rule] of everyRouteRule(hamur.routeRules)) {
    if (rule.function?.maxDuration !== undefined)
      buildLogger("hamur").warn(
        diagnostic(
          "HAMUR_W2072",
          `function.maxDuration is not read on the netlify preset (route rule ${JSON.stringify(pattern)})`,
        ),
      )
  }
  for (const warning of skipped) buildLogger("hamur").warn(diagnostic("HAMUR_W2047", warning))
  const legacy = join(rootDir, ".netlify/functions-internal")
  await rm(join(legacy, "server.mjs"), { force: true })
  await rmdir(legacy).catch((error: NodeJS.ErrnoException) => {
    if (error.code !== "ENOENT" && error.code !== "ENOTEMPTY") throw error
  })
}

/** The public files as the paths Netlify's static layer answers: a page file also answers at its directory and without `.html`. */
function netlifyServed(files: string[]): string[] {
  return files.flatMap((file) => {
    if (file.endsWith("/index.html"))
      return [file, file.slice(0, -"index.html".length), file.slice(0, -"/index.html".length) || "/"]
    return file.endsWith(".html") ? [file, file.slice(0, -".html".length)] : [file]
  })
}

/** The most `excludedPath` entries one edge function gets; the page states no limit, so this is a bound that keeps the list readable. */
export const EDGE_EXCLUDED_LIMIT = 100
const EDGE_EXCLUDED_LENGTH = 200

/** `excludedPath` of the Edge Function: the public files, collapsed by directory past `EDGE_EXCLUDED_LIMIT` entries, never a path the app answers (its pages, handlers and the `/_hamur/` endpoints). */
export function edgeExcludedPaths(hamur: HamurContext, files: string[]): { paths: string[]; warnings: string[] } {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const routes = [
    ...pageGlobs(hamur.routes),
    ...hamur.serverRoutes.map((route) => pathGlob(route.path)),
    ...workerEndpoints(hamur),
  ].map((path) => `${base}${path}`)
  const found = publicExclusions({
    files: netlifyServed(files),
    home: `${base}/`,
    routes,
    room: EDGE_EXCLUDED_LIMIT,
    blocked: () => false,
    length: EDGE_EXCLUDED_LENGTH,
  })
  const warnings = [
    ...found.tooLong.map(
      (path) =>
        `excludedPath leaves out ${path}: it is over ${EDGE_EXCLUDED_LENGTH} characters; the Edge Function answers it`,
    ),
    ...(found.cut
      ? [
          `excludedPath lists ${EDGE_EXCLUDED_LIMIT} of ${found.cut} public path rules; the Edge Function answers the rest`,
        ]
      : []),
  ]
  return { paths: found.rules, warnings }
}

/** Lambda cannot serve `.output/public`; the build says where the files go and that counting limits are per instance. */
export async function finalizeAwsLambda(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "aws-lambda")
  buildLogger("hamur").info(
    `aws-lambda: ${join(hamur.options.outputDir, "public")} is not served by the function; upload it to S3 or put it behind CloudFront, and zip ${join(hamur.options.outputDir, "server")} as the function`,
  )
}

/** Lambda@Edge cannot serve `.output/public`; the build says where the files go and what the function needs. */
export async function finalizeLambdaEdge(hamur: HamurContext): Promise<void> {
  await rateLimitInMemory(hamur, "lambda-edge")
  buildLogger("hamur").info(
    `lambda-edge: ${join(hamur.options.outputDir, "public")} is not served by the function; put it on the origin (S3 or a custom origin), and zip ${join(hamur.options.outputDir, "server")} as a function in us-east-1, published as a numbered version and attached to an origin-request trigger`,
  )
}

const AMPLIFY_ENTRY = `import { fileURLToPath } from "node:url";
// the node entry listens only when it is the process's main script
process.argv[1] = fileURLToPath(new URL("./server/index.mjs", import.meta.url));
await import("./server/index.mjs");
`

/** The deploy manifest of Amplify Hosting; `routes` holds at most 25 items, so it never lists public files. */
export function amplifyManifest(hamur: HamurContext): Record<string, unknown> {
  const base = hamur.options.app.baseURL.replace(/\/+$/, "")
  const compute = { kind: "Compute", src: "default" }
  return {
    version: 1,
    framework: { name: "hamur", version: hamurPackage.version },
    routes: [
      ...(assetsPath(hamur)
        ? [
            {
              path: `${base}/${assetsPath(hamur)}*`,
              target: { kind: "Static", cacheControl: "public, max-age=31536000, immutable" },
            },
          ]
        : []),
      { path: `${base}/*.*`, target: { kind: "Static" }, fallback: compute },
      { path: "/*", target: compute },
    ],
    computeResources: [{ name: "default", runtime: "nodejs24.x", entrypoint: "index.mjs" }],
  }
}

/** `.amplify-hosting/`: `static/` (the public files under the base path), `compute/default/` (the node entry beside `server/` and `public/`) and `deploy-manifest.json`. */
export async function finalizeAwsAmplify(hamur: HamurContext): Promise<void> {
  const { rootDir, outputDir } = hamur.options
  const dir = join(rootDir, ".amplify-hosting")
  await rm(dir, { recursive: true, force: true })
  const base = hamur.options.app.baseURL.replace(/^\/+|\/+$/g, "")
  await cp(join(outputDir, "public"), join(dir, "static", ...base.split("/").filter(Boolean)), { recursive: true })
  const compute = join(dir, "compute/default")
  await cp(join(outputDir, "server"), join(compute, "server"), { recursive: true })
  await cp(join(outputDir, "public"), join(compute, "public"), { recursive: true })
  await Bun.write(join(compute, "index.mjs"), AMPLIFY_ENTRY)
  await Bun.write(join(dir, "deploy-manifest.json"), `${JSON.stringify(amplifyManifest(hamur), null, 2)}\n`)
}

const YAML_PLAIN = /^[A-Za-z0-9_./][A-Za-z0-9_./ -]*$/
const YAML_NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/
const YAML_WORD = /^(?:true|false|null|yes|no|on|off|y|n|~)$/i

function yamlScalar(value: unknown): string {
  if (typeof value === "string")
    return YAML_PLAIN.test(value) && !value.endsWith(" ") && !YAML_NUMBER.test(value) && !YAML_WORD.test(value)
      ? value
      : JSON.stringify(value)
  return String(value)
}

/** The lines of a YAML mapping for plain JSON data: strings stay plain where YAML would read them back as strings, else JSON-quoted (a YAML double-quoted scalar). */
export function yamlLines(value: Record<string, unknown>, indent = 0): string[] {
  const pad = "  ".repeat(indent)
  return Object.entries(value).flatMap(([key, item]): string[] => {
    if (Array.isArray(item)) {
      if (!item.length) return [`${pad}${key}: []`]
      return [
        `${pad}${key}:`,
        ...item.flatMap((entry) =>
          isRecord(entry)
            ? yamlLines(entry, indent + 2).map((line, at) => (at === 0 ? `${pad}  - ${line.trimStart()}` : line))
            : [`${pad}  - ${yamlScalar(entry)}`],
        ),
      ]
    }
    if (isRecord(item))
      return Object.keys(item).length ? [`${pad}${key}:`, ...yamlLines(item, indent + 1)] : [`${pad}${key}: {}`]
    return [`${pad}${key}: ${yamlScalar(item)}`]
  })
}

/** `.apphosting/bundle.yaml` as App Hosting's output bundle specification lists its keys; `firebase.appHosting` joins `runConfig` after `runCommand`. */
export function appHostingBundle(hamur: HamurContext): string {
  const { rootDir, outputDir } = hamur.options
  const output = relative(rootDir, outputDir) || "."
  const { runCommand: _, ...runConfig } = (hamur.options.firebase.appHosting ?? {}) as Record<string, unknown>
  const bundle = {
    version: "v1",
    runConfig: { runCommand: `node ${output}/server/index.mjs`, ...runConfig },
    outputFiles: { serverApp: { include: [output] } },
    metadata: {
      framework: "hamur",
      frameworkVersion: hamurPackage.version,
      adapterPackageName: "hamur",
      adapterVersion: hamurPackage.version,
    },
  }
  return `${yamlLines(bundle).join("\n")}\n`
}

/** The node build plus `<rootDir>/.apphosting/bundle.yaml`. */
export async function finalizeFirebaseAppHosting(hamur: HamurContext): Promise<void> {
  await Bun.write(join(hamur.options.rootDir, ".apphosting/bundle.yaml"), appHostingBundle(hamur))
}

/** A host alias is the node build; the log names the host and, where the host reads a file or command, the line to add. */
export function finalizeHost(host: string, hint?: string): () => Promise<void> {
  return async () => {
    const log = buildLogger("hamur")
    log.info(`Building for node, host ${host}`)
    if (hint) log.info(hint)
  }
}

/** Cloud Run is the node build; the log names the host and the Docker hint. */
export async function finalizeCloudRun(): Promise<void> {
  const log = buildLogger("hamur")
  log.info("Building for node, host cloud-run")
  log.info("Cloud Run runs a container: `hamur build --docker` writes a Dockerfile for this node build")
}

/** `dist/` as the netlify preset writes it and the Edge Function `.netlify/v1/edge-functions/server.mjs`: the server bundle with the `config` export (`path: "/*"`, `excludedPath` the public files), which Netlify reads from the function's own source. */
export async function finalizeNetlifyEdge(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "netlify-edge")
  await rateLimitInMemory(hamur, "netlify-edge")
  const { rootDir, outputDir } = hamur.options
  const dist = join(rootDir, "dist")
  await rm(dist, { recursive: true, force: true })
  await copyPublicBelowBase(hamur, dist)
  await writeRuleFiles(hamur, dist)
  await writeNetlifyConfig(hamur)
  const files = (await readdir(dist, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(dist, join(entry.parentPath, entry.name)).split(sep).join("/")}`)
    .filter((path) => path !== "/_headers" && path !== "/_redirects")
  const { paths, warnings } = edgeExcludedPaths(hamur, files)
  for (const warning of warnings) buildLogger("hamur").warn(diagnostic("HAMUR_W2073", warning))
  const dir = join(rootDir, ".netlify/v1/edge-functions")
  await mkdir(dir, { recursive: true })
  const bundle = (await Bun.file(join(outputDir, "server/index.mjs")).text()).replace(
    /\n?\/\/# sourceMappingURL=\S+\s*$/,
    "\n",
  )
  const config = { path: "/*", excludedPath: paths }
  // the bundle may declare its own top-level `config`; Netlify's bundler imports the module and reads the export, so an alias is enough
  await Bun.write(
    join(dir, "server.mjs"),
    `${bundle}${bundle.endsWith("\n") ? "" : "\n"}const __hamurNetlifyEdgeConfig = ${JSON.stringify(config)};\nexport { __hamurNetlifyEdgeConfig as config };\n`,
  )
}
